<?php

declare(strict_types=1);

use App\Services\Extraction\ReadabilityWebPageReader;
use Tests\TestCase;

uses(TestCase::class);
use Illuminate\Support\Facades\Http;

it('extracts the title and article text from an html page', function () {
    $paragraph = str_repeat('PostgreSQL stores vectors with pgvector and supports hybrid search. ', 12);

    Http::fake([
        'https://example.com/*' => Http::response(<<<HTML
            <!DOCTYPE html>
            <html>
            <head><title>Databases weekly</title></head>
            <body>
                <article>
                    <h1>Databases weekly</h1>
                    <p>{$paragraph}</p>
                </article>
            </body>
            </html>
            HTML),
    ]);

    $extracted = app(ReadabilityWebPageReader::class)->read('https://example.com/databases');

    expect($extracted->title)->toBe('Databases weekly')
        ->and($extracted->text)->toContain('pgvector');

    Http::assertSent(fn ($request) => $request->url() === 'https://example.com/databases');
});

it('fails when the page has no article text', function () {
    Http::fake([
        'https://example.com/*' => Http::response('<html><head><title>Empty</title></head><body></body></html>'),
    ]);

    expect(fn () => app(ReadabilityWebPageReader::class)->read('https://example.com/empty'))
        ->toThrow(RuntimeException::class);
});
