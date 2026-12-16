<?php

declare(strict_types=1);

use App\Enums\ItemStatus;
use App\Enums\ItemType;
use App\Jobs\ExtractItem;
use App\Models\Item;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;

it('rejects a missing bearer token', function () {
    $this->postJson('/api/items', ['url' => 'https://example.com/a'])
        ->assertUnauthorized();
});

it('rejects a request that is not exactly one of url or file', function (array $payload) {
    Queue::fake();

    $response = $this->withToken('test-token')->post('/api/items', $payload, [
        'Accept' => 'application/json',
    ]);

    $response->assertStatus(422)
        ->assertJsonStructure(['message', 'errors']);

    Queue::assertNothingPushed();
})->with([
    'neither' => [[]],
    'text only' => [['text' => 'a note']],
    'both' => [[
        'url' => 'https://example.com/a',
        'file' => UploadedFile::fake()->create('a.pdf', 10, 'application/pdf'),
    ]],
]);

it('rejects an unsupported mime type', function () {
    $file = UploadedFile::fake()->create('sheet.csv', 5, 'text/csv');

    $this->withToken('test-token')->post('/api/items', [
        'file' => $file,
    ], ['Accept' => 'application/json'])
        ->assertStatus(422)
        ->assertJsonStructure(['message', 'errors' => ['file']]);
});

it('rejects a file over the configured max size', function () {
    config(['services.uploads.max_kilobytes' => 10]);

    $file = UploadedFile::fake()->create('big.pdf', 20, 'application/pdf');

    $this->withToken('test-token')->post('/api/items', [
        'file' => $file,
    ], ['Accept' => 'application/json'])
        ->assertStatus(422)
        ->assertJsonStructure(['message', 'errors' => ['file']]);
});

it('creates a pending link and queues the pipeline', function () {
    prepareItemSchema();
    Queue::fake();

    $response = $this->withToken('test-token')->post('/api/items', [
        'url' => 'https://example.com/databases',
    ], ['Accept' => 'application/json']);

    $response->assertStatus(202)
        ->assertJsonPath('data.type', 'link')
        ->assertJsonPath('data.status', 'pending')
        ->assertJsonPath('data.source_url', 'https://example.com/databases')
        ->assertJsonPath('data.category', null)
        ->assertJsonPath('data.tags', [])
        ->assertJsonPath('data.error', null);

    $id = $response->json('data.id');
    expect($id)->toBeString()->toMatch('/^[0-9a-f-]{36}$/');

    $item = Item::query()->first();
    expect($item)->not->toBeNull()
        ->and($item->id)->toBe($id)
        ->and($item->type)->toBe(ItemType::Link)
        ->and($item->status)->toBe(ItemStatus::Pending)
        ->and($item->file_path)->toBeNull();

    Queue::assertPushed(ExtractItem::class, fn (ExtractItem $job): bool => $job->itemId === $item->id);
});

it('stores an uploaded file using the detected extension', function (string $name, string $mime, string $type, string $extension) {
    prepareItemSchema();
    Queue::fake();
    Storage::fake('uploads');

    $file = UploadedFile::fake()->create($name, 20, $mime);

    $response = $this->withToken('test-token')->post('/api/items', [
        'file' => $file,
    ], ['Accept' => 'application/json']);

    $response->assertStatus(202)
        ->assertJsonPath('data.type', $type)
        ->assertJsonPath('data.source_url', null);

    $item = Item::query()->first();
    expect($item->file_path)->toEndWith('.'.$extension)
        ->and($item->mime_type)->toBe($mime);
    Storage::disk('uploads')->assertExists($item->file_path);
    Queue::assertPushed(ExtractItem::class);
})->with([
    'pdf' => ['notes.pdf', 'application/pdf', 'pdf', 'pdf'],
    'image' => ['shot.png', 'image/png', 'image', 'png'],
    'audio' => ['note.mp3', 'audio/mpeg', 'audio', 'mp3'],
]);

it('accepts a webm file detected as video/webm as audio', function () {
    prepareItemSchema();
    Queue::fake();
    Storage::fake('uploads');

    $file = UploadedFile::fake()->create('note.webm', 20, 'video/webm');

    $this->withToken('test-token')->post('/api/items', [
        'file' => $file,
    ], ['Accept' => 'application/json'])
        ->assertStatus(202)
        ->assertJsonPath('data.type', 'audio');

    $item = Item::query()->first();
    expect($item->type)->toBe(ItemType::Audio)
        ->and($item->mime_type)->toBe('video/webm');
    Queue::assertPushed(ExtractItem::class);
});

function prepareItemSchema(): void
{
    if (config('database.default') !== 'pgsql') {
        test()->markTestSkipped('Requires PostgreSQL with the SCRUM-18 schema.');
    }

    Artisan::call('migrate:fresh', ['--force' => true]);
}
