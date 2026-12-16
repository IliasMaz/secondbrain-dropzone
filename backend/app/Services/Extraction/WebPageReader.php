<?php

declare(strict_types=1);

namespace App\Services\Extraction;

interface WebPageReader
{
    public function read(string $url): ExtractedContent;
}
