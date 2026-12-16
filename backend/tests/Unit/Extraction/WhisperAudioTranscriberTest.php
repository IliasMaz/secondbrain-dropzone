<?php

declare(strict_types=1);

use App\Services\Extraction\WhisperAudioTranscriber;
use Tests\TestCase;

uses(TestCase::class);
use Illuminate\Support\Facades\Http;

it('posts the audio file and returns the transcript', function () {
    $path = storage_path('framework/testing-note.mp3');
    file_put_contents($path, 'audio-bytes');

    Http::fake([
        'http://whisper.test/*' => Http::response(['text' => 'remember the movie night']),
    ]);

    $text = app(WhisperAudioTranscriber::class)->transcribe($path);

    expect($text)->toBe('remember the movie night');
    Http::assertSent(fn ($request) => $request->url() === 'http://whisper.test/transcribe'
        && $request->isMultipart());
});
