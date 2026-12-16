<?php

declare(strict_types=1);

namespace App\Services\Extraction;

final class ExtractedContent
{
    public function __construct(
        public readonly string $text,
        public readonly ?string $title = null,
    ) {}
}
