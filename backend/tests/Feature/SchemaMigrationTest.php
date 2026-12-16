<?php

declare(strict_types=1);

use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;

function requiresPostgres(): void
{
    if (config('database.default') !== 'pgsql') {
        test()->markTestSkipped('Requires PostgreSQL 17 with pgvector (CI / local Docker).');
    }
}

function tableExists(string $table): bool
{
    return (bool) DB::selectOne(
        'select to_regclass(?) as name',
        ['public.'.$table],
    )?->name;
}

function extensionExists(string $extension): bool
{
    return (bool) DB::table('pg_extension')->where('extname', $extension)->exists();
}

function insertItem(array $overrides = []): string
{
    $id = (string) str()->uuid();

    $payload = array_merge([
        'id' => $id,
        'type' => 'pdf',
        'status' => 'pending',
        'title' => 'Sample item',
        'source_url' => null,
        'file_path' => 'uploads/sample.pdf',
        'mime_type' => 'application/pdf',
        'raw_text' => 'sample text',
        'summary' => 'sample summary',
        'category_id' => null,
        'error' => null,
        'created_at' => now(),
        'updated_at' => now(),
    ], $overrides);

    DB::table('items')->insert($payload);

    return $id;
}

beforeEach(function () {
    requiresPostgres();
    Artisan::call('migrate:fresh', ['--force' => true]);
});

it('creates domain tables, queue tables, and extensions', function () {
    expect(extensionExists('vector'))->toBeTrue();
    expect(extensionExists('unaccent'))->toBeTrue();

    foreach (['categories', 'tags', 'item_tags', 'items', 'jobs', 'failed_jobs'] as $table) {
        expect(tableExists($table))->toBeTrue("Expected table {$table} to exist");
    }

    expect(tableExists('item_chunks'))->toBeFalse();

    $embeddingType = DB::selectOne("
        select format_type(a.atttypid, a.atttypmod) as typ
        from pg_attribute a
        join pg_class c on c.oid = a.attrelid
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public'
          and c.relname = 'items'
          and a.attname = 'embedding'
          and a.attnum > 0
          and not a.attisdropped
    ")->typ;

    expect($embeddingType)->toBe('vector(1024)');

    $indexes = collect(DB::select("
        select indexname, indexdef
        from pg_indexes
        where schemaname = 'public' and tablename = 'items'
    "))->keyBy('indexname');

    expect($indexes->has('items_created_at_desc_index'))->toBeTrue();
    expect($indexes->has('items_status_created_at_desc_index'))->toBeTrue();
    expect($indexes->has('items_category_id_created_at_desc_index'))->toBeTrue();
    expect($indexes['items_category_id_created_at_desc_index']->indexdef)
        ->toContain('(category_id, created_at DESC)');
});

it('seeds exactly the six PO-locked categories', function () {
    $rows = DB::table('categories')->orderBy('slug')->get(['slug', 'name']);

    expect($rows)->toHaveCount(6);
    expect($rows->map(fn ($row) => [$row->slug, $row->name])->all())->toBe([
        ['ideas', 'Ideas'],
        ['movies-tv', 'Movies & TV'],
        ['personal', 'Personal'],
        ['recipes', 'Recipes'],
        ['technology', 'Technology'],
        ['work', 'Work'],
    ]);
});

it('enforces status, type, link url, slug format, and case-insensitive tag uniqueness', function () {
    expect(fn () => insertItem(['status' => 'done']))
        ->toThrow(QueryException::class);

    expect(fn () => insertItem(['type' => 'note']))
        ->toThrow(QueryException::class);

    expect(fn () => insertItem(['type' => 'link', 'source_url' => null]))
        ->toThrow(QueryException::class);

    insertItem([
        'type' => 'link',
        'source_url' => 'https://example.test/article',
        'file_path' => null,
        'mime_type' => null,
    ]);

    expect(fn () => DB::table('categories')->insert([
        'slug' => 'Bad_Slug',
        'name' => 'Bad',
        'created_at' => now(),
        'updated_at' => now(),
    ]))->toThrow(QueryException::class);

    DB::table('tags')->insert([
        'name' => 'DataBases',
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    expect(fn () => DB::table('tags')->insert([
        'name' => ' databases ',
        'created_at' => now(),
        'updated_at' => now(),
    ]))->toThrow(QueryException::class);
});

it('cascades item_tags deletes and restricts category delete while referenced', function () {
    $categoryId = DB::table('categories')->where('slug', 'technology')->value('id');

    // category_id stays null while processing.
    $pendingId = insertItem(['category_id' => null, 'status' => 'pending']);
    expect(DB::table('items')->where('id', $pendingId)->value('category_id'))->toBeNull();

    $itemId = insertItem(['category_id' => $categoryId, 'status' => 'ready']);

    $tagId = (string) str()->uuid();
    DB::table('tags')->insert([
        'id' => $tagId,
        'name' => 'cascade-tag',
        'created_at' => now(),
        'updated_at' => now(),
    ]);
    DB::table('item_tags')->insert([
        'item_id' => $itemId,
        'tag_id' => $tagId,
    ]);

    DB::table('tags')->where('id', $tagId)->delete();
    expect(DB::table('item_tags')->where('item_id', $itemId)->exists())->toBeFalse();

    $tagId = (string) str()->uuid();
    DB::table('tags')->insert([
        'id' => $tagId,
        'name' => 'cascade-tag-2',
        'created_at' => now(),
        'updated_at' => now(),
    ]);
    DB::table('item_tags')->insert([
        'item_id' => $itemId,
        'tag_id' => $tagId,
    ]);

    expect(fn () => DB::table('categories')->where('id', $categoryId)->delete())
        ->toThrow(QueryException::class);

    DB::table('items')->where('id', $itemId)->delete();
    expect(DB::table('item_tags')->where('tag_id', $tagId)->exists())->toBeFalse();

    DB::table('categories')->where('id', $categoryId)->delete();
    expect(DB::table('categories')->where('id', $categoryId)->exists())->toBeFalse();
});

it('rolls back domain migrations cleanly and re-migrates', function () {
    // SCRUM-18 adds 4 domain migrations; SCRUM-28 adds a 5th search migration on top.
    $steps = file_exists(database_path('migrations/2026_12_16_181000_add_search_indexes_and_hybrid_search.php'))
        ? 5
        : 4;

    Artisan::call('migrate:rollback', ['--step' => $steps, '--force' => true]);

    foreach (['categories', 'tags', 'item_tags', 'items'] as $table) {
        expect(tableExists($table))->toBeFalse("Expected {$table} to be removed");
    }

    expect(extensionExists('vector'))->toBeFalse();
    expect(extensionExists('unaccent'))->toBeFalse();
    expect(DB::selectOne("
        select 1 as ok from pg_ts_config
        where cfgname = 'dz_mixed' and cfgnamespace = 'public'::regnamespace
    "))->toBeNull();

    Artisan::call('migrate', ['--force' => true]);

    foreach (['categories', 'tags', 'item_tags', 'items', 'jobs', 'failed_jobs'] as $table) {
        expect(tableExists($table))->toBeTrue();
    }

    expect(extensionExists('vector'))->toBeTrue();
    expect(extensionExists('unaccent'))->toBeTrue();
    expect(DB::table('categories')->count())->toBe(6);
});
