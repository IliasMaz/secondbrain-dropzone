<?php

declare(strict_types=1);

use App\Services\Search\HybridSearchRepository;

it('formats a pgvector literal without spaces', function () {
    $literal = HybridSearchRepository::vectorLiteral([0.5, 1, 0.25, 0]);

    expect($literal)->toBe('[0.5,1,0.25,0]');
});

it('formats all 1024 dimensions', function () {
    $values = array_fill(0, 1024, 0.125);
    $literal = HybridSearchRepository::vectorLiteral($values);

    expect($literal)->toStartWith('[')
        ->and($literal)->toEndWith(']')
        ->and(substr_count($literal, ','))->toBe(1023)
        ->and($literal)->not->toContain(' ');
});
