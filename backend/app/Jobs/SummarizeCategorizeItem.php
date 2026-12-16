<?php

declare(strict_types=1);

namespace App\Jobs;

use App\Enums\Category as CategorySlug;
use App\Models\Category;
use App\Models\Item;
use App\Models\Tag;
use App\Services\Summarization\Summarizer;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use RuntimeException;

class SummarizeCategorizeItem implements ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    public int $timeout = 180;

    public function __construct(public string $itemId) {}

    public function handle(Summarizer $summarizer): void
    {
        $item = Item::query()->findOrFail($this->itemId);
        $draft = $summarizer->summarize((string) $item->raw_text, $item->title);

        $categoryId = Category::query()->where('slug', $draft->category)->value('id')
            ?? Category::query()->where('slug', CategorySlug::Ideas->value)->value('id');

        if ($categoryId === null) {
            throw new RuntimeException('Category [ideas] is missing.');
        }

        $item->update([
            'title' => $draft->title,
            'summary' => $draft->summary,
            'category_id' => $categoryId,
        ]);

        $this->syncTags($item, $draft->tags);
    }

    /**
     * @param  list<string>  $names
     */
    private function syncTags(Item $item, array $names): void
    {
        $ids = [];

        foreach ($names as $name) {
            $name = trim($name);
            if ($name === '') {
                continue;
            }

            $tag = Tag::query()
                ->whereRaw('lower(trim(name)) = ?', [mb_strtolower($name)])
                ->first();

            if ($tag === null) {
                $tag = Tag::query()->create(['name' => $name]);
            }

            $ids[] = $tag->id;
        }

        $item->tags()->sync($ids);
    }
}
