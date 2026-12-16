<?php

declare(strict_types=1);

use App\Http\Controllers\Api\ItemController;
use App\Http\Controllers\HealthController;
use Illuminate\Support\Facades\Route;

Route::get('/health', HealthController::class);

Route::middleware('auth.token')->group(function (): void {
    Route::post('/items', [ItemController::class, 'store']);
});
