<?php

declare(strict_types=1);

namespace App\Services\Embedding;

use App\Contracts\EmbeddingProvider;
use Illuminate\Support\Facades\Http;
use RuntimeException;

final class OllamaEmbeddingProvider implements EmbeddingProvider
{
    public function embed(string $text): array
    {
        $baseUrl = rtrim((string) config('services.ollama.base_url'), '/');
        $model = (string) config('services.ollama.embed_model', 'bge-m3');
        $dimensions = (int) config('services.embed.dimensions', 1024);

        if ($baseUrl === '' || $model === '') {
            throw new RuntimeException('OLLAMA_BASE_URL and OLLAMA_EMBED_MODEL must be configured.');
        }

        $maxChars = max(1, (int) config('services.embed.max_chars', 6000));
        $input = mb_substr($text, 0, $maxChars);

        $response = Http::timeout(60)
            ->acceptJson()
            ->post($baseUrl.'/api/embed', [
                'model' => $model,
                'input' => $input,
            ]);

        $response->throw();

        $vector = $response->json('embeddings.0');
        if (! is_array($vector)) {
            $vector = $response->json('embedding');
        }

        if (! is_array($vector) || ! array_is_list($vector)) {
            throw new RuntimeException('The embedding response did not include a vector.');
        }

        $floats = array_map(static fn (mixed $value): float => (float) $value, $vector);

        if (count($floats) !== $dimensions) {
            throw new RuntimeException(sprintf(
                'Expected a %d-dimension embedding, got %d.',
                $dimensions,
                count($floats),
            ));
        }

        return $floats;
    }
}
