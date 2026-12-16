<?php

declare(strict_types=1);

namespace App\Providers;

use App\Contracts\EmbeddingProvider;
use App\Services\Embedding\FakeEmbeddingProvider;
use App\Services\Embedding\OllamaEmbeddingProvider;
use App\Services\Extraction\AudioTranscriber;
use App\Services\Extraction\ImageTextReader;
use App\Services\Extraction\PdfTextReader;
use App\Services\Extraction\PopplerPdfTextReader;
use App\Services\Extraction\ReadabilityWebPageReader;
use App\Services\Extraction\TesseractImageTextReader;
use App\Services\Extraction\WebPageReader;
use App\Services\Extraction\WhisperAudioTranscriber;
use App\Services\Summarization\OllamaSummarizer;
use App\Services\Summarization\Summarizer;
use Illuminate\Support\ServiceProvider;
use Pgvector\Laravel\Schema;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind(WebPageReader::class, ReadabilityWebPageReader::class);
        $this->app->bind(PdfTextReader::class, PopplerPdfTextReader::class);
        $this->app->bind(ImageTextReader::class, TesseractImageTextReader::class);
        $this->app->bind(AudioTranscriber::class, WhisperAudioTranscriber::class);
        $this->app->bind(Summarizer::class, OllamaSummarizer::class);
        $this->app->bind(EmbeddingProvider::class, function (): EmbeddingProvider {
            return match ((string) config('services.embedding.provider', 'fake')) {
                'ollama' => $this->app->make(OllamaEmbeddingProvider::class),
                'fake' => $this->app->make(FakeEmbeddingProvider::class),
                default => throw new \RuntimeException('EMBEDDING_PROVIDER must be ollama or fake.'),
            };
        });
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // The package migration runs CREATE EXTENSION, which sqlite tests cannot.
        // Register the column macro here and create the extension from the
        // temporary items migration only when the driver is pgsql.
        Schema::register();
    }
}
