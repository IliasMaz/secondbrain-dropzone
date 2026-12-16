<?php

declare(strict_types=1);

namespace App\Services\Extraction;

interface AudioTranscriber
{
    public function transcribe(string $absolutePath): string;
}
