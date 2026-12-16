<?php

declare(strict_types=1);

namespace App\Jobs;

use App\Enums\ItemStatus;
use App\Models\Item;
use App\Services\Extraction\ItemContentExtractor;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class ExtractItem implements ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    public int $timeout = 180;

    public function __construct(public string $itemId) {}

    public function handle(ItemContentExtractor $extractor): void
    {
        $item = Item::query()->findOrFail($this->itemId);

        $item->update([
            'status' => ItemStatus::Processing,
            'error' => null,
        ]);

        $extracted = $extractor->extract($item);

        $item->update([
            'raw_text' => $extracted->text,
            'title' => $item->title ?: $extracted->title,
        ]);
    }
}
