<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Contracts\EmbeddingProvider;
use App\Http\Controllers\Controller;
use App\Http\Resources\ItemResource;
use App\Services\Search\HybridSearchRepository;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Throwable;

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

        $embedding = null;
        if ($mode !== 'keyword') {
            try {
                $embedding = $this->embedding($embeddings, $query);
            } catch (Throwable $exception) {
                if ($mode === 'vector') {
                    return response()->json([
                        'message' => 'Embedding is unavailable.',
                    ], 503);
                }

                Log::warning('Embedding failed; falling back to keyword search.', [
                    'error' => $exception->getMessage(),
                ]);
                $mode = 'keyword';
            }
        }

        $rows = $search->search($query, $embedding, $limit, $mode);

        return response()->json([
            'data' => array_map(static fn (array $row): array => [
                'item' => (new ItemResource($row['item']))->resolve(),
                'score' => $row['score'],
            ], $rows),
        ]);
    }

    /**
     * @return list<float>
     */
    private function embedding(EmbeddingProvider $embeddings, string $query): array
    {
        $vector = $embeddings->embed($query);

        if (count($vector) !== 1024) {
            throw new \RuntimeException(sprintf(
                'Expected a 1024-dimension embedding, got %d.',
                count($vector),
            ));
        }

        return $vector;
    }
}
