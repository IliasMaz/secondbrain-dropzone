<?php

declare(strict_types=1);

namespace App\Providers;

use App\Contracts\EmbeddingProvider;
use Illuminate\Support\ServiceProvider;
use RuntimeException;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // SCRUM-22 owns OllamaEmbeddingProvider and FakeEmbeddingProvider.
        // This placeholder lets the container build the search controller until that binding lands.
        $this->app->bind(EmbeddingProvider::class, fn (): EmbeddingProvider => new class implements EmbeddingProvider
        {
            public function embed(string $text): array
            {
                throw new RuntimeException('EmbeddingProvider is provided by SCRUM-22.');
            }
        });
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        //
    }
}
