<?php

declare(strict_types=1);

namespace App\Services\Embeddings;

use App\Models\Item;
use RuntimeException;

/**
 * Builds the string sent to bge-m3: title, summary, then extracted text,
 * truncated so it fits the model context.
 */
final class EmbeddableText
{
    public function forItem(Item $item): string
    {
        $parts = [];
        foreach ([$item->title, $item->summary, $item->raw_text] as $part) {
            if (is_string($part) && trim($part) !== '') {
                $parts[] = trim($part);
            }
        }

        $text = trim(implode("\n\n", $parts));
        if ($text === '') {
            throw new RuntimeException('There is no text to embed.');
        }

        $max = max(1, (int) config('services.embed.max_chars', 6000));
        if (mb_strlen($text) > $max) {
            return mb_substr($text, 0, $max);
        }

        return $text;
    }
}
