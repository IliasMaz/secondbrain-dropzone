<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Enums\ItemStatus;
use App\Enums\ItemType;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreItemRequest;
use App\Http\Resources\ItemResource;
use App\Models\Item;
use App\Services\Ingestion\IngestionPipeline;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Str;

class ItemController extends Controller
{
    public function store(StoreItemRequest $request, IngestionPipeline $pipeline): JsonResponse
    {
        if ($request->hasFile('file')) {
            $file = $request->file('file');
            $mime = (string) $file->getMimeType();
            $extension = $file->extension();
            $storedName = Str::uuid()->toString().($extension !== '' ? '.'.$extension : '');
            $path = $file->storeAs('', $storedName, 'uploads');

            if (! is_string($path) || $path === '') {
                return response()->json([
                    'message' => 'The file could not be stored.',
                ], 500);
            }

            $item = Item::query()->create([
                'type' => ItemType::fromMimeType($mime),
                'status' => ItemStatus::Pending,
                'file_path' => $path,
                'mime_type' => $mime,
                'source_url' => null,
            ]);
        } else {
            $item = Item::query()->create([
                'type' => ItemType::Link,
                'status' => ItemStatus::Pending,
                'source_url' => $request->string('url')->toString(),
                'file_path' => null,
            ]);
        }

        $pipeline->dispatch($item);

        return (new ItemResource($item->load(['category', 'tags'])))
            ->response()
            ->setStatusCode(202);
    }
}
