<?php

declare(strict_types=1);

namespace App\Contracts;

interface EmbeddingProvider
{
    /**
     * @return list<float> Exactly 1024 floats.
     */
    public function embed(string $text): array;
}
