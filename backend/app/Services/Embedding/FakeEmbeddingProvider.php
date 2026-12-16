<?php

declare(strict_types=1);

namespace App\Services\Embedding;

use App\Contracts\EmbeddingProvider;

/**
 * Deterministic 1024-float vector derived from a hash of the input.
 * The same text always embeds to the same vector. No network.
 */
final class FakeEmbeddingProvider implements EmbeddingProvider
{
    public function embed(string $text): array
    {
        $dimensions = (int) config('services.embed.dimensions', 1024);
        $material = hash('sha256', $text, true);
        $vector = [];

        while (count($vector) < $dimensions) {
            $material = hash('sha256', $material, true);
            $length = strlen($material);
            for ($index = 0; $index < $length && count($vector) < $dimensions; $index++) {
                $vector[] = (ord($material[$index]) / 255) * 2 - 1;
            }
        }

        return $vector;
    }
}
