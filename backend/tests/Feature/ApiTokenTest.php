<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Route;

beforeEach(function () {
    Route::middleware('auth.token')->get('/api/probe', fn () => response()->json(['ok' => true]));
});

it('rejects a missing bearer token', function () {
    $this->getJson('/api/probe')->assertUnauthorized();
});

it('rejects a wrong bearer token', function () {
    $this->withToken('wrong')->getJson('/api/probe')->assertUnauthorized();
});

it('accepts the configured bearer token', function () {
    $this->withToken('test-token')->getJson('/api/probe')->assertOk();
});
