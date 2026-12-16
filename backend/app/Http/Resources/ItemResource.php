<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Item;
use BackedEnum;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Item
 */
class ItemResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'type' => $this->type instanceof BackedEnum ? $this->type->value : $this->type,
            'status' => $this->status instanceof BackedEnum ? $this->status->value : $this->status,
            'title' => $this->title,
            'summary' => $this->summary,
            'category' => $this->category?->slug,
            'tags' => $this->relationLoaded('tags')
                ? $this->tags->pluck('name')->values()->all()
                : [],
            'source_url' => $this->source_url,
            'error' => $this->error,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
