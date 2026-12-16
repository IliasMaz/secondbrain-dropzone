<?php

declare(strict_types=1);

namespace App\Services\Summarization;

final class SummaryDraft
{
    /**
     * @param  list<string>  $tags
     */
    public function __construct(
        public readonly string $title,
        public readonly string $summary,
        public readonly string $category,
        public readonly array $tags,
    ) {}
}
