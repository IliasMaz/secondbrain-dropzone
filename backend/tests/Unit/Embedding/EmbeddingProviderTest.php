<?php

declare(strict_types=1);

use App\Models\Item;
use App\Services\Embedding\FakeEmbeddingProvider;
use App\Services\Embedding\OllamaEmbeddingProvider;
use App\Services\Embeddings\EmbeddableText;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

uses(TestCase::class);

it('returns a 1024 dimension vector from ollama', function () {
    $vector = array_fill(0, 1024, 0.25);

    Http::fake([
        'http://ollama.test/api/embed' => Http::response([
            'embeddings' => [$vector],
        ]),
    ]);

    $embedded = app(OllamaEmbeddingProvider::class)->embed('title and body');

    expect($embedded)->toHaveCount(1024)
        ->and($embedded[0])->toBe(0.25);
});

it('rejects a vector with the wrong number of dimensions', function () {
    Http::fake([
        'http://ollama.test/api/embed' => Http::response([
            'embeddings' => [[0.1, 0.2]],
        ]),
    ]);

    expect(fn () => app(OllamaEmbeddingProvider::class)->embed('text'))
        ->toThrow(RuntimeException::class, '1024-dimension');
});

it('truncates the ollama input to the configured context limit', function () {
    config(['services.embed.max_chars' => 12]);

    Http::fake([
        'http://ollama.test/api/embed' => Http::response([
            'embeddings' => [array_fill(0, 1024, 0.1)],
        ]),
    ]);

    app(OllamaEmbeddingProvider::class)->embed(str_repeat('abcdef', 10));

    Http::assertSent(fn ($request) => $request['input'] === 'abcdefabcdef');
});

it('builds a deterministic 1024 dimension fake vector from the text', function () {
    $provider = app(FakeEmbeddingProvider::class);

    $first = $provider->embed('same text');
    $again = $provider->embed('same text');
    $other = $provider->embed('other text');

    expect($first)->toHaveCount(1024)
        ->and($first)->toBe($again)
        ->and($first)->not->toBe($other);
});

it('joins title summary and extracted text for embedding', function () {
    config(['services.embed.max_chars' => 20]);

    $item = new Item([
        'title' => 'Title',
        'summary' => 'Summary',
        'raw_text' => str_repeat('x', 100),
    ]);

    $text = app(EmbeddableText::class)->forItem($item);

    expect(mb_strlen($text))->toBe(20)
        ->and($text)->toStartWith('Title');
});
