<?php

declare(strict_types=1);

namespace App\Services\Extraction;

interface ImageTextReader
{
    public function read(string $absolutePath): string;
}
