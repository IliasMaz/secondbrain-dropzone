<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;

/**
 * Build a deterministic 1024-dim vector with a single hot index (and a tiny bias)
 * so cosine distance ranking is predictable without any EmbeddingProvider.
 *
 * @return list<float>
 */
function syntheticEmbedding(int $hotIndex, float $bias = 0.0): array
{
    $vector = array_fill(0, 1024, 0.0);
    $vector[$hotIndex] = 1.0;
    if ($bias !== 0.0) {
        $vector[($hotIndex + 1) % 1024] = $bias;
    }

    return $vector;
}

function embeddingLiteral(array $vector): string
{
    return '['.implode(',', array_map(
        static fn (float $v): string => rtrim(rtrim(sprintf('%.8F', $v), '0'), '.'),
        $vector,
    )).']';
}

function insertSearchItem(array $overrides = []): string
{
    $id = (string) str()->uuid();

    $payload = array_merge([
        'id' => $id,
        'type' => 'pdf',
        'status' => 'ready',
        'title' => 'Untitled',
        'source_url' => null,
        'file_path' => 'uploads/sample.pdf',
        'mime_type' => 'application/pdf',
        'raw_text' => null,
        'summary' => null,
        'category_id' => null,
        'error' => null,
        'created_at' => now(),
        'updated_at' => now(),
    ], $overrides);

    $embedding = $payload['embedding'] ?? null;
    unset($payload['embedding']);

    DB::table('items')->insert($payload);

    if ($embedding !== null) {
        DB::update(
            'update items set embedding = ?::vector where id = ?',
            [embeddingLiteral($embedding), $id],
        );
    }

    return $id;
}

function hybridSearch(
    string $queryText,
    ?array $queryEmbedding = null,
    int $limit = 20,
    string $mode = 'hybrid',
): array {
    $embeddingSql = $queryEmbedding === null ? 'null' : '?::vector';
    $bindings = $queryEmbedding === null
        ? [$queryText, $limit, $mode]
        : [$queryText, embeddingLiteral($queryEmbedding), $limit, $mode];

    return DB::select(
        "select * from hybrid_search(?, {$embeddingSql}, ?, ?)",
        $bindings,
    );
}

beforeEach(function () {
    if (config('database.default') !== 'pgsql') {
        test()->markTestSkipped('Requires PostgreSQL 17 with pgvector (CI / local Docker).');
    }

    Artisan::call('migrate:fresh', ['--force' => true]);
});

it('creates dz_mixed, search_vector GIN, HNSW, and hybrid_search', function () {
    $config = DB::selectOne("
        select cfgname
        from pg_ts_config
        where cfgname = 'dz_mixed' and cfgnamespace = 'public'::regnamespace
    ");
    expect($config)->not->toBeNull();

    expect(DB::selectOne("
        select 1 as ok
        from pg_attribute a
        join pg_class c on c.oid = a.attrelid
        where c.relname = 'items' and a.attname = 'search_vector' and not a.attisdropped
    "))->not->toBeNull();

    $indexes = collect(DB::select("
        select indexname, indexdef
        from pg_indexes
        where schemaname = 'public' and tablename = 'items'
    "))->keyBy('indexname');

    expect($indexes->has('items_search_vector_gin'))->toBeTrue();
    expect($indexes['items_search_vector_gin']->indexdef)->toContain('USING gin');
    expect($indexes->has('items_embedding_hnsw'))->toBeTrue();
    expect($indexes['items_embedding_hnsw']->indexdef)->toContain('USING hnsw');
    expect($indexes['items_embedding_hnsw']->indexdef)->toContain('vector_cosine_ops');

    expect(DB::selectOne("
        select 1 as ok
        from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = 'hybrid_search'
    "))->not->toBeNull();
});

it('matches Greek stemming, English stemming, and ignores accents', function () {
    $greekId = insertSearchItem([
        'title' => 'Οδηγός βάσεις δεδομένων',
        'raw_text' => 'κείμενο για βάσεις δεδομένων',
    ]);
    $englishId = insertSearchItem([
        'title' => 'Working with databases',
        'raw_text' => 'notes about databases',
    ]);
    $accentId = insertSearchItem([
        'title' => 'café notes',
        'raw_text' => 'a café guide',
    ]);

    $greekHits = hybridSearch('βάση δεδομένων', null, 10, 'keyword');
    expect(collect($greekHits)->pluck('item_id')->all())->toContain($greekId);

    $englishHits = hybridSearch('database', null, 10, 'keyword');
    expect(collect($englishHits)->pluck('item_id')->all())->toContain($englishId);

    $accentHits = hybridSearch('cafe', null, 10, 'keyword');
    expect(collect($accentHits)->pluck('item_id')->all())->toContain($accentId);
});

it('ranks hybrid, keyword, and vector modes and respects limit', function () {
    // Keyword-only leg: no embedding, so hybrid fusion cannot boost it via the vector leg.
    $keywordBest = insertSearchItem([
        'title' => 'Postgres databases primer',
        'summary' => 'keyword heavy databases article',
        'raw_text' => 'databases databases databases',
        'embedding' => null,
        'created_at' => now()->subMinutes(3),
        'updated_at' => now()->subMinutes(3),
    ]);

    $vectorBest = insertSearchItem([
        'title' => 'Unrelated gardening tips',
        'summary' => 'plants and soil',
        'raw_text' => 'tomatoes and cucumbers',
        'embedding' => syntheticEmbedding(0),
        'created_at' => now()->subMinutes(2),
        'updated_at' => now()->subMinutes(2),
    ]);

    $hybridBoth = insertSearchItem([
        'title' => 'Databases and vectors',
        'summary' => 'databases meet embeddings',
        'raw_text' => 'databases',
        'embedding' => syntheticEmbedding(0, 0.05),
        'created_at' => now()->subMinute(),
        'updated_at' => now()->subMinute(),
    ]);

    $pending = insertSearchItem([
        'title' => 'Pending databases draft',
        'raw_text' => 'databases',
        'status' => 'pending',
        'embedding' => syntheticEmbedding(0),
    ]);

    $queryEmbedding = syntheticEmbedding(0);

    $keywordRows = hybridSearch('databases', null, 10, 'keyword');
    expect(collect($keywordRows)->pluck('item_id')->all())->not->toContain($pending);
    expect($keywordRows[0]->item_id)->toBe($keywordBest);
    expect($keywordRows[0]->semantic_rank)->toBeNull();
    expect($keywordRows[0]->keyword_rank)->toBeInt();

    $vectorRows = hybridSearch('ignored text', $queryEmbedding, 10, 'vector');
    expect(collect($vectorRows)->pluck('item_id')->all())->not->toContain($pending);
    expect($vectorRows[0]->item_id)->toBe($vectorBest);
    expect($vectorRows[0]->keyword_rank)->toBeNull();
    expect($vectorRows[0]->semantic_rank)->toBe(1);

    $hybridRows = hybridSearch('databases', $queryEmbedding, 10, 'hybrid');
    expect(collect($hybridRows)->pluck('item_id')->all())->toContain($hybridBoth);
    expect(collect($hybridRows)->pluck('item_id')->all())->not->toContain($pending);
    // Item present in both legs gets the highest RRF score.
    expect($hybridRows[0]->item_id)->toBe($hybridBoth);
    expect((float) $hybridRows[0]->score)->toBeGreaterThan((float) $hybridRows[1]->score);

    $limited = hybridSearch('databases', $queryEmbedding, 1, 'hybrid');
    expect($limited)->toHaveCount(1);
    expect($limited[0]->item_id)->toBe($hybridBoth);

    $invalid = hybridSearch('databases', $queryEmbedding, 10, 'nope');
    expect($invalid)->toBe([]);
});

it('rolls back search migration cleanly and re-migrates', function () {
    Artisan::call('migrate:rollback', ['--step' => 1, '--force' => true]);

    expect(DB::selectOne("
        select 1 as ok from pg_ts_config
        where cfgname = 'dz_mixed' and cfgnamespace = 'public'::regnamespace
    "))->toBeNull();

    expect(DB::selectOne("
        select 1 as ok from pg_attribute a
        join pg_class c on c.oid = a.attrelid
        where c.relname = 'items' and a.attname = 'search_vector' and not a.attisdropped
    "))->toBeNull();

    expect(DB::selectOne("
        select 1 as ok from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = 'hybrid_search'
    "))->toBeNull();

    $indexes = collect(DB::select("
        select indexname from pg_indexes
        where schemaname = 'public' and tablename = 'items'
    "))->pluck('indexname');

    expect($indexes)->not->toContain('items_search_vector_gin');
    expect($indexes)->not->toContain('items_embedding_hnsw');

    Artisan::call('migrate', ['--force' => true]);

    expect(DB::selectOne("
        select 1 as ok from pg_ts_config
        where cfgname = 'dz_mixed' and cfgnamespace = 'public'::regnamespace
    "))->not->toBeNull();

    expect(DB::selectOne("
        select 1 as ok from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = 'hybrid_search'
    "))->not->toBeNull();
});
