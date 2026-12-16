<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Contracts\EmbeddingProvider;
use App\Http\Controllers\Controller;
use App\Http\Resources\ItemResource;
use App\Services\Search\HybridSearchRepository;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SearchController extends Controller
{
    public function __invoke(
        Request $request,
        EmbeddingProvider $embeddings,
        HybridSearchRepository $search,
    ): JsonResponse {
        $validated = $request->validate([
            'q' => ['required', 'string', 'max:2000'],
            'limit' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'mode' => ['sometimes', 'in:hybrid,keyword,vector'],
        ]);

        $mode = $validated['mode'] ?? 'hybrid';
        $limit = (int) ($validated['limit'] ?? 20);
        $query = $validated['q'];

        $embedding = $mode === 'keyword' ? null : $embeddings->embed($query);

        $rows = $search->search($query, $embedding, $limit, $mode);

        return response()->json([
            'data' => array_map(static fn (array $row): array => [
                'item' => (new ItemResource($row['item']))->resolve(),
                'score' => $row['score'],
            ], $rows),
        ]);
    }
}
