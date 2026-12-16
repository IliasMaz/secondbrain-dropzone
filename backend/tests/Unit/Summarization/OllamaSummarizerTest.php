<?php

declare(strict_types=1);

use App\Services\Summarization\OllamaSummarizer;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Tests\TestCase;

uses(TestCase::class);

function summaryPayload(string $category): array
{
    return [
        'message' => [
            'content' => json_encode([
                'title' => 'Databases weekly',
                'summary' => 'A short note about pgvector.',
                'category' => $category,
                'tags' => ['postgres', 'vectors'],
            ]),
        ],
    ];
}

it('maps a category label to its slug', function () {
    Http::fake([
        'http://ollama.test/api/chat' => Http::response(summaryPayload('Technology')),
    ]);

    $draft = app(OllamaSummarizer::class)->summarize('PostgreSQL and pgvector.', 'hint');

    expect($draft->title)->toBe('Databases weekly')
        ->and($draft->summary)->toBe('A short note about pgvector.')
        ->and($draft->category)->toBe('technology')
        ->and($draft->tags)->toBe(['postgres', 'vectors']);

    Http::assertSentCount(1);
});

it('accepts a category slug as well as a label', function () {
    Http::fake([
        'http://ollama.test/api/chat' => Http::response(summaryPayload(' movies-tv ')),
    ]);

    $draft = app(OllamaSummarizer::class)->summarize('A film note.');

    expect($draft->category)->toBe('movies-tv');
    Http::assertSentCount(1);
});

it('retries once when the first category is not in the locked list', function () {
    Http::fake([
        'http://ollama.test/api/chat' => Http::sequence()
            ->push(summaryPayload('Sports'))
            ->push(summaryPayload('Recipes')),
    ]);

    $draft = app(OllamaSummarizer::class)->summarize('Bake the bread.');

    expect($draft->category)->toBe('recipes');
    Http::assertSentCount(2);
});

it('falls back to ideas when both category answers are invalid', function () {
    Log::spy();

    Http::fake([
        'http://ollama.test/api/chat' => Http::sequence()
            ->push(summaryPayload('Sports'))
            ->push(summaryPayload('Nope')),
    ]);

    $draft = app(OllamaSummarizer::class)->summarize('An uncategorized note.');

    expect($draft->category)->toBe('ideas')
        ->and($draft->title)->toBe('Databases weekly');

    Http::assertSentCount(2);
    Log::shouldHaveReceived('warning')
        ->once()
        ->withArgs(fn (string $message, array $context): bool => str_contains($message, 'falling back to ideas')
            && ($context['category'] ?? null) === 'Nope');
});

it('rejects a response that is not json', function () {
    Http::fake([
        'http://ollama.test/api/chat' => Http::response([
            'message' => ['content' => 'not json'],
        ]),
    ]);

    expect(fn () => app(OllamaSummarizer::class)->summarize('text'))
        ->toThrow(RuntimeException::class);
});
