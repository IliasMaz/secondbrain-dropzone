<?php

declare(strict_types=1);

namespace App\Jobs;

use App\Contracts\EmbeddingProvider;
use App\Enums\ItemStatus;
use App\Models\Item;
use App\Services\Embeddings\EmbeddableText;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class EmbedItem implements ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    public int $timeout = 180;

    public function __construct(public string $itemId) {}

    public function handle(EmbeddingProvider $embeddings, EmbeddableText $text): void
    {
        $item = Item::query()->findOrFail($this->itemId);
        $vector = $embeddings->embed($text->forItem($item));

        $item->update([
            'embedding' => $vector,
            'status' => ItemStatus::Ready,
            'error' => null,
        ]);
    }
}
