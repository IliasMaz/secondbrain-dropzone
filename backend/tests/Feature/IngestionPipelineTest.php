<?php

declare(strict_types=1);

use App\Enums\ItemStatus;
use App\Jobs\EmbedItem;
use Illuminate\Support\Facades\Artisan;

beforeEach(function () {
    if (config('database.default') !== 'pgsql') {
        test()->markTestSkipped('Requires PostgreSQL with the SCRUM-18 schema.');
    }

    Artisan::call('migrate:fresh', ['--force' => true]);
});

use App\Jobs\ExtractItem;
use App\Jobs\SummarizeCategorizeItem;
use App\Models\Item;
use App\Services\Ingestion\IngestionPipeline;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Storage;

function articleHtml(): string
{
    $paragraph = str_repeat('PostgreSQL stores vectors with pgvector and supports hybrid search. ', 12);

    return <<<HTML
        <!DOCTYPE html>
        <html>
        <head><title>Databases weekly</title></head>
        <body><article><h1>Databases weekly</h1><p>{$paragraph}</p></article></body>
        </html>
        HTML;
}

function fakeSuccessfulProviders(): void
{
    Http::fake([
        'https://example.com/*' => Http::response(articleHtml()),
        'http://ollama.test/api/chat' => Http::response([
            'message' => [
                'content' => json_encode([
                    'title' => 'Databases weekly',
                    'summary' => 'Notes on storing vectors in Postgres.',
                    'category' => 'Technology',
                    'tags' => ['postgres'],
                ]),
            ],
        ]),
        'http://ollama.test/api/embed' => Http::response([
            'embeddings' => [array_fill(0, 1024, 0.5)],
        ]),
        'http://whisper.test/*' => Http::response(['text' => 'remember the movie night']),
    ]);

    Process::fake([
        '*pdftotext*' => Process::result(output: 'Recipe for bread.'),
        '*tesseract*' => Process::result(output: 'Screenshot about databases'),
    ]);
}

it('dispatches extract then summarize then embed', function () {
    Bus::fake();
    $item = Item::factory()->link()->create();

    app(IngestionPipeline::class)->dispatch($item);

    Bus::assertDispatched(ExtractItem::class, function (ExtractItem $job) use ($item) {
        expect($job->itemId)->toBe($item->id);
        $job->assertHasChain([
            new SummarizeCategorizeItem($item->id),
            new EmbedItem($item->id),
        ]);

        return true;
    });
});

it('moves a link from pending to ready with summary category tags and embedding', function () {
    fakeSuccessfulProviders();
    $item = Item::factory()->link()->create([
        'source_url' => 'https://example.com/databases',
    ]);

    app(IngestionPipeline::class)->dispatch($item);

    $item->refresh();

    expect($item->status)->toBe(ItemStatus::Ready)
        ->and($item->title)->toBe('Databases weekly')
        ->and($item->summary)->toBe('Notes on storing vectors in Postgres.')
        ->and($item->category?->slug)->toBe('technology')
        ->and($item->tags()->pluck('name')->all())->toBe(['postgres'])
        ->and($item->raw_text)->toContain('pgvector')
        ->and($item->error)->toBeNull()
        ->and($item->embedding)->not->toBeNull()
        ->and($item->embedding->toArray())->toHaveCount(1024);
});

it('extracts pdf image and audio files before summarizing', function (string $factory, string $filename, string $needle) {
    Storage::fake('uploads');
    Storage::disk('uploads')->put($filename, 'bytes');
    fakeSuccessfulProviders();

    $item = Item::factory()->{$factory}()->create([
        'file_path' => $filename,
    ]);

    app(IngestionPipeline::class)->dispatch($item);

    $item->refresh();

    expect($item->status)->toBe(ItemStatus::Ready)
        ->and($item->raw_text)->toContain($needle);
})->with([
    'pdf' => ['pdf', 'sample.pdf', 'Recipe for bread.'],
    'image' => ['image', 'shot.png', 'Screenshot about databases'],
    'audio' => ['audio', 'note.mp3', 'remember the movie night'],
]);

it('marks the item failed when a later step throws', function () {
    Http::fake([
        'https://example.com/*' => Http::response(articleHtml()),
        'http://ollama.test/api/chat' => Http::response('nope', 500),
    ]);

    $item = Item::factory()->link()->create([
        'source_url' => 'https://example.com/databases',
    ]);

    expect(fn () => app(IngestionPipeline::class)->dispatch($item))
        ->toThrow(Exception::class);

    $item->refresh();

    expect($item->status)->toBe(ItemStatus::Failed)
        ->and($item->error)->not->toBeNull()
        ->and($item->raw_text)->toContain('pgvector');
});
