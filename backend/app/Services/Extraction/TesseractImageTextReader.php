<?php

declare(strict_types=1);

namespace App\Services\Extraction;

use Illuminate\Support\Facades\Process;
use RuntimeException;

final class TesseractImageTextReader implements ImageTextReader
{
    public function read(string $absolutePath): string
    {
        if (! is_file($absolutePath)) {
            throw new RuntimeException('The image file is missing.');
        }

        $languages = (string) config('services.ocr.langs', 'ell+eng');

        $result = Process::timeout(60)->run([
            'tesseract',
            $absolutePath,
            'stdout',
            '-l',
            $languages,
        ]);

        if (! $result->successful()) {
            throw new RuntimeException(trim($result->errorOutput()) !== ''
                ? 'tesseract failed: '.trim($result->errorOutput())
                : 'tesseract failed.');
        }

        $text = trim($result->output());
        if ($text === '') {
            throw new RuntimeException('OCR did not find any text.');
        }

        return $text;
    }
}
