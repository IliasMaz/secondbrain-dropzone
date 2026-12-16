<?php

declare(strict_types=1);

namespace App\Services\Search;

use App\Models\Item;
use Illuminate\Support\Facades\DB;

/**
 * Calls Dimitra's hybrid_search(query_text, query_embedding, result_limit, mode).
 * The embedding is a pgvector literal string bound as ?::vector, never a PHP array.
 * Keyword mode passes NULL and does not need a vector.
 */
class HybridSearchRepository
{
    /**
     * @param  list<float>  $values
     */
    public static function vectorLiteral(array $values): string
    {
        $parts = array_map(static function (float|int|string $value): string {
            $formatted = rtrim(rtrim(sprintf('%.8F', (float) $value), '0'), '.');

            return $formatted === '' || $formatted === '-' ? '0' : $formatted;
        }, $values);

        return '['.implode(',', $parts).']';
    }

    /**
     * @param  list<float>|null  $embedding
     * @return list<array{item: Item, score: float}>
     */
    public function search(string $queryText, ?array $embedding, int $limit, string $mode): array
    {
        $literal = $embedding === null ? null : self::vectorLiteral($embedding);

        $rows = DB::select(
            'select * from hybrid_search(?, ?::vector, ?, ?)',
            [$queryText, $literal, $limit, $mode],
        );

        $ids = array_map(static fn (object $row): string => (string) $row->item_id, $rows);
        $items = Item::query()
            ->with(['category', 'tags'])
            ->whereIn('id', $ids)
            ->get()
            ->keyBy('id');

        $results = [];
        foreach ($rows as $row) {
            $item = $items->get((string) $row->item_id);
            if ($item === null) {
                continue;
            }

            $results[] = [
                'item' => $item,
                'score' => (float) $row->score,
            ];
        }

        return $results;
    }
}
