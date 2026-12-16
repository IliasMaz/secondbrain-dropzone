<?php

declare(strict_types=1);

use App\Services\Extraction\PopplerPdfTextReader;
use Tests\TestCase;

uses(TestCase::class);
use Illuminate\Support\Facades\Process;

it('reads text from pdftotext stdout', function () {
    $path = storage_path('framework/testing-sample.pdf');
    file_put_contents($path, '%PDF-1.4 sample');

    Process::fake([
        '*pdftotext*' => Process::result(output: "Recipe title\nMix the flour."),
    ]);

    $text = app(PopplerPdfTextReader::class)->read($path);

    expect($text)->toBe("Recipe title\nMix the flour.");
    Process::assertRan(function ($process) use ($path): bool {
        $command = implode(' ', (array) $process->command);

        return str_contains($command, 'pdftotext') && str_contains($command, $path);
    });
});

it('fails when pdftotext returns no text', function () {
    $path = storage_path('framework/testing-empty.pdf');
    file_put_contents($path, '%PDF-1.4 empty');

    Process::fake([
        '*pdftotext*' => Process::result(output: '   '),
    ]);

    expect(fn () => app(PopplerPdfTextReader::class)->read($path))
        ->toThrow(RuntimeException::class, 'extractable text');
});
