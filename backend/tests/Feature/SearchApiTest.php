<?php

declare(strict_types=1);

use App\Contracts\EmbeddingProvider;
use App\Services\Search\HybridSearchRepository;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Mockery\MockInterface;

it('rejects a missing bearer token', function () {
    $this->getJson('/api/search?q=databases')->assertUnauthorized();
});

it('rejects a missing query and an unknown mode', function (string $query) {
    $this->withToken('test-token')->getJson($query)
        ->assertStatus(422)
        ->assertJsonStructure(['message', 'errors']);
})->with([
    'missing q' => ['/api/search'],
    'bad mode' => ['/api/search?q=databases&mode=rrf'],
]);

it('skips the embedding provider in keyword mode', function () {
    $embeddings = Mockery::mock(EmbeddingProvider::class);
    $embeddings->shouldNotReceive('embed');
    $this->app->instance(EmbeddingProvider::class, $embeddings);

    $this->mock(HybridSearchRepository::class, function (MockInterface $mock): void {
        $mock->shouldReceive('search')
            ->once()
            ->with('databases', null, 20, 'keyword')
            ->andReturn([]);
    });

    $this->withToken('test-token')
        ->getJson('/api/search?q=databases&mode=keyword')
        ->assertOk()
        ->assertJsonPath('data', []);
});

it('rejects a query longer than 2000 characters', function () {
    $this->withToken('test-token')
        ->getJson('/api/search?q='.str_repeat('a', 2001))
        ->assertStatus(422)
        ->assertJsonStructure(['message', 'errors' => ['q']]);
});

it('falls back to keyword when hybrid embedding fails', function () {
    Log::spy();

    $embeddings = Mockery::mock(EmbeddingProvider::class);
    $embeddings->shouldReceive('embed')->once()->andThrow(new RuntimeException('down'));
    $this->app->instance(EmbeddingProvider::class, $embeddings);

    $this->mock(HybridSearchRepository::class, function (MockInterface $mock): void {
        $mock->shouldReceive('search')
            ->once()
            ->with('databases', null, 20, 'keyword')
            ->andReturn([]);
    });

    $this->withToken('test-token')
        ->getJson('/api/search?q=databases&mode=hybrid')
        ->assertOk()
        ->assertJsonPath('data', []);

    Log::shouldHaveReceived('warning')->once();
});

it('returns 503 when vector embedding fails or has the wrong length', function (mixed $result) {
    $embeddings = Mockery::mock(EmbeddingProvider::class);
    if ($result instanceof Throwable) {
        $embeddings->shouldReceive('embed')->once()->andThrow($result);
    } else {
        $embeddings->shouldReceive('embed')->once()->andReturn($result);
    }
    $this->app->instance(EmbeddingProvider::class, $embeddings);

    $this->mock(HybridSearchRepository::class, function (MockInterface $mock): void {
        $mock->shouldNotReceive('search');
    });

    $this->withToken('test-token')
        ->getJson('/api/search?q=databases&mode=vector')
        ->assertStatus(503)
        ->assertJsonStructure(['message']);
})->with([
    'provider error' => [new RuntimeException('down')],
    'wrong dimensions' => [[0.1, 0.2]],
]);

it('embeds the query for hybrid and vector modes', function (string $mode) {
    $vector = array_fill(0, 1024, 0.25);

    $embeddings = Mockery::mock(EmbeddingProvider::class);
    $embeddings->shouldReceive('embed')->once()->with('databases')->andReturn($vector);
    $this->app->instance(EmbeddingProvider::class, $embeddings);

    $this->mock(HybridSearchRepository::class, function (MockInterface $mock) use ($mode, $vector): void {
        $mock->shouldReceive('search')
            ->once()
            ->with('databases', $vector, 5, $mode)
            ->andReturn([]);
    });

    $this->withToken('test-token')
        ->getJson('/api/search?q=databases&mode='.$mode.'&limit=5')
        ->assertOk()
        ->assertJsonPath('data', []);
})->with(['hybrid', 'vector']);

it('searches through hybrid_search on postgres', function (string $mode) {
    if (config('database.default') !== 'pgsql') {
        $this->markTestSkipped('Requires PostgreSQL 17 with pgvector (CI / local Docker).');
    }

    Artisan::call('migrate:fresh', ['--force' => true]);

    $categoryId = DB::table('categories')->where('slug', 'technology')->value('id');
    $tagId = (string) str()->uuid();
    DB::table('tags')->insert([
        'id' => $tagId,
        'name' => 'postgres',
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    $vector = array_fill(0, 1024, 0.0);
    $vector[0] = 1.0;

    $id = (string) str()->uuid();
    DB::table('items')->insert([
        'id' => $id,
        'type' => 'link',
        'status' => 'ready',
        'title' => 'Postgres databases primer',
        'source_url' => 'https://example.com/databases',
        'summary' => 'keyword heavy databases article',
        'raw_text' => 'databases databases databases',
        'category_id' => $categoryId,
        'created_at' => now(),
        'updated_at' => now(),
    ]);
    DB::table('item_tags')->insert([
        'item_id' => $id,
        'tag_id' => $tagId,
    ]);
    DB::update(
        'update items set embedding = ?::vector where id = ?',
        [HybridSearchRepository::vectorLiteral($vector), $id],
    );

    DB::table('items')->insert([
        'id' => (string) str()->uuid(),
        'type' => 'link',
        'status' => 'pending',
        'title' => 'Pending databases draft',
        'source_url' => 'https://example.com/pending',
        'raw_text' => 'databases',
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    $embeddings = Mockery::mock(EmbeddingProvider::class);
    if ($mode === 'keyword') {
        $embeddings->shouldNotReceive('embed');
    } else {
        $embeddings->shouldReceive('embed')->once()->andReturn($vector);
    }
    $this->app->instance(EmbeddingProvider::class, $embeddings);

    $response = $this->withToken('test-token')
        ->getJson('/api/search?q=databases&mode='.$mode.'&limit=10');

    $response->assertOk();
    $ids = collect($response->json('data'))->pluck('item.id');
    expect($ids)->toContain($id)
        ->and($ids)->not->toContain(DB::table('items')->where('status', 'pending')->value('id'));

    $hit = collect($response->json('data'))->firstWhere('item.id', $id);
    expect($hit['item']['category'])->toBe('technology')
        ->and($hit['item']['tags'])->toBe(['postgres'])
        ->and($hit['item']['status'])->toBe('ready')
        ->and($hit['score'])->toBeGreaterThan(0);
})->with(['hybrid', 'keyword', 'vector']);
