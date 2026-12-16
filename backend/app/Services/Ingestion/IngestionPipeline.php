<?php

declare(strict_types=1);

namespace App\Services\Ingestion;

use App\Enums\ItemStatus;
use App\Jobs\EmbedItem;
use App\Jobs\ExtractItem;
use App\Jobs\SummarizeCategorizeItem;
use App\Models\Item;
use Illuminate\Support\Facades\Bus;
use Throwable;

/**
 * Dispatches extract -> summarize/categorize -> embed as one Bus::chain.
 *
 * Retry always restarts the chain from the first job. Resuming at the failed
 * step would need extra bookkeeping, and a full restart overwrites partial
 * writes (raw text, summary, embedding) cleanly.
 *
 * Any exception fails the chain. The catch callback stores the message on the
 * item and sets status to failed. With the sync driver Laravel still rethrows
 * after the callback; the database driver records the failure on the worker.
 */
final class IngestionPipeline
{
    public function dispatch(Item $item): void
    {
        $itemId = $item->id;

        Bus::chain([
            new ExtractItem($itemId),
            new SummarizeCategorizeItem($itemId),
            new EmbedItem($itemId),
        ])->catch(function (Throwable $exception) use ($itemId): void {
            Item::query()->whereKey($itemId)->update([
                'status' => ItemStatus::Failed->value,
                'error' => mb_substr($exception->getMessage(), 0, 2000),
            ]);
        })->dispatch();
    }
}
