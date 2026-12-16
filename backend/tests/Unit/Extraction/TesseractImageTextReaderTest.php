<?php

declare(strict_types=1);

use App\Services\Extraction\TesseractImageTextReader;
use Tests\TestCase;

uses(TestCase::class);
use Illuminate\Support\Facades\Process;

it('reads ocr text with the configured languages', function () {
    $path = storage_path('framework/testing-shot.png');
    file_put_contents($path, 'png');

    Process::fake([
        '*tesseract*' => Process::result(output: 'Καλημέρα database'),
    ]);

    $text = app(TesseractImageTextReader::class)->read($path);

    expect($text)->toBe('Καλημέρα database');
    Process::assertRan(function ($process): bool {
        $command = implode(' ', (array) $process->command);

        return str_contains($command, 'tesseract') && str_contains($command, 'ell+eng');
    });
});
