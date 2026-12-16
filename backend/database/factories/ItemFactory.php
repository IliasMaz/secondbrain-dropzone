<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\ItemStatus;
use App\Enums\ItemType;
use App\Models\Item;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Item>
 */
class ItemFactory extends Factory
{
    protected $model = Item::class;

    public function definition(): array
    {
        return [
            'type' => ItemType::Link,
            'status' => ItemStatus::Pending,
            'source_url' => 'https://example.com/article',
            'file_path' => null,
            'title' => null,
            'raw_text' => null,
            'summary' => null,
            'category_id' => null,
            'tags' => null,
            'error' => null,
            'embedding' => null,
        ];
    }

    public function link(): static
    {
        return $this->state(fn () => [
            'type' => ItemType::Link,
            'source_url' => 'https://example.com/article',
            'file_path' => null,
        ]);
    }

    public function pdf(): static
    {
        return $this->state(fn () => [
            'type' => ItemType::Pdf,
            'source_url' => null,
            'file_path' => 'sample.pdf',
        ]);
    }

    public function image(): static
    {
        return $this->state(fn () => [
            'type' => ItemType::Image,
            'source_url' => null,
            'file_path' => 'shot.png',
        ]);
    }

    public function audio(): static
    {
        return $this->state(fn () => [
            'type' => ItemType::Audio,
            'source_url' => null,
            'file_path' => 'note.mp3',
        ]);
    }
}
