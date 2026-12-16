<?php

declare(strict_types=1);

namespace App\Services\Extraction;

use fivefilters\Readability\Configuration;
use fivefilters\Readability\ParseException;
use fivefilters\Readability\Readability;
use Illuminate\Support\Facades\Http;
use RuntimeException;

final class ReadabilityWebPageReader implements WebPageReader
{
    public function read(string $url): ExtractedContent
    {
        $response = Http::timeout(20)
            ->withHeaders([
                'User-Agent' => 'SecondBrainDropzone/0.1',
                'Accept' => 'text/html,application/xhtml+xml',
            ])
            ->get($url);

        $response->throw();

        $html = $response->body();
        if (trim($html) === '') {
            throw new RuntimeException('The page response was empty.');
        }

        $configuration = new Configuration;
        $configuration->setCharThreshold(50);
        $configuration->setOriginalURL($url);

        $readability = new Readability($configuration);

        try {
            $readability->parse($html);
        } catch (ParseException $exception) {
            throw new RuntimeException('Could not extract article text: '.$exception->getMessage(), 0, $exception);
        }

        $text = $this->toPlainText((string) $readability->getContent());
        if ($text === '') {
            throw new RuntimeException('The page did not contain extractable article text.');
        }

        $title = trim((string) $readability->getTitle());

        return new ExtractedContent($text, $title !== '' ? $title : null);
    }

    private function toPlainText(string $html): string
    {
        $withBreaks = preg_replace('/<(br|\/p|\/div|\/h[1-6]|\/li|\/tr)\b[^>]*>/i', "\n", $html) ?? $html;
        $text = html_entity_decode(strip_tags($withBreaks), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $text = preg_replace("/[ \t]+/", ' ', $text) ?? $text;
        $text = preg_replace("/\n{3,}/", "\n\n", $text) ?? $text;

        return trim($text);
    }
}
