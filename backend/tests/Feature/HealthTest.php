<?php

declare(strict_types=1);

it('returns ok without a bearer token', function () {
    $this->getJson('/api/health')
        ->assertOk()
        ->assertExactJson(['status' => 'ok']);
});
