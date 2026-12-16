<?php

declare(strict_types=1);

namespace App\Services\Extraction;

use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * POSTs the audio file as multipart field "file" to WHISPER_BASE_URL/transcribe.
 * The sidecar responds with JSON {"text": "..."}.
 */
final class WhisperAudioTranscriber implements AudioTranscriber
{
    public function transcribe(string $absolutePath): string
    {
        if (! is_file($absolutePath)) {
            throw new RuntimeException('The audio file is missing.');
        }

        $baseUrl = rtrim((string) config('services.whisper.base_url'), '/');
        if ($baseUrl === '') {
            throw new RuntimeException('WHISPER_BASE_URL is not configured.');
        }

        $url = $baseUrl.'/transcribe';

        $response = Http::timeout(120)
            ->attach('file', file_get_contents($absolutePath) ?: '', basename($absolutePath))
            ->post($url);

        $response->throw();

        $text = $response->json('text') ?? $response->json('transcript');
        if (! is_string($text) || trim($text) === '') {
            throw new RuntimeException('The transcription response did not include text.');
        }

        return trim($text);
    }
}
