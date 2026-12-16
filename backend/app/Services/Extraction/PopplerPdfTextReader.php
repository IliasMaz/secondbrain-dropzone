<?php

declare(strict_types=1);

namespace App\Services\Extraction;

use Illuminate\Support\Facades\Process;
use RuntimeException;

final class PopplerPdfTextReader implements PdfTextReader
{
    public function read(string $absolutePath): string
    {
        $this->assertReadableFile($absolutePath);

        $result = Process::timeout(60)->run([
            'pdftotext',
            '-layout',
            $absolutePath,
            '-',
        ]);

        if (! $result->successful()) {
            throw new RuntimeException(trim($result->errorOutput()) !== ''
                ? 'pdftotext failed: '.trim($result->errorOutput())
                : 'pdftotext failed.');
        }

        $text = trim($result->output());
        if ($text === '') {
            throw new RuntimeException('The PDF did not contain extractable text.');
        }

        return $text;
    }

    private function assertReadableFile(string $absolutePath): void
    {
        if (! is_file($absolutePath)) {
            throw new RuntimeException('The PDF file is missing.');
        }
    }
}
