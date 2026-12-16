<?php

declare(strict_types=1);

namespace App\Services\Extraction;

interface PdfTextReader
{
    public function read(string $absolutePath): string;
}
