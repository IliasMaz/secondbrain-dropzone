<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // migrate:fresh drops tables/columns but not text search configs or functions.
        DB::statement('DROP FUNCTION IF EXISTS hybrid_search(text, vector(1024), integer, text)');
        DB::statement('DROP TEXT SEARCH CONFIGURATION IF EXISTS public.dz_mixed CASCADE');

        DB::statement('
            CREATE TEXT SEARCH CONFIGURATION public.dz_mixed (COPY = simple)
        ');

        DB::statement('
            ALTER TEXT SEARCH CONFIGURATION public.dz_mixed
            ALTER MAPPING FOR asciiword, asciihword, hword_asciipart
            WITH unaccent, english_stem
        ');

        DB::statement('
            ALTER TEXT SEARCH CONFIGURATION public.dz_mixed
            ALTER MAPPING FOR word, hword, hword_part
            WITH unaccent, greek_stem
        ');

        // Cast the config name to regconfig so to_tsvector is immutable for a generated column.
        DB::statement("
            ALTER TABLE items
            ADD COLUMN search_vector tsvector
            GENERATED ALWAYS AS (
                setweight(to_tsvector('public.dz_mixed'::regconfig, coalesce(title, '')), 'A')
                || setweight(to_tsvector('public.dz_mixed'::regconfig, coalesce(summary, '')), 'B')
                || setweight(
                    to_tsvector('public.dz_mixed'::regconfig, left(coalesce(raw_text, ''), 500000)),
                    'C'
                )
            ) STORED
        ");

        DB::statement('CREATE INDEX items_search_vector_gin ON items USING gin (search_vector)');

        DB::statement('
            CREATE INDEX items_embedding_hnsw
            ON items
            USING hnsw (embedding vector_cosine_ops)
            WITH (m = 16, ef_construction = 64)
        ');

        DB::statement(<<<'SQL'
CREATE OR REPLACE FUNCTION hybrid_search(
    query_text text,
    query_embedding vector(1024) DEFAULT NULL,
    result_limit int DEFAULT 20,
    mode text DEFAULT 'hybrid'
)
RETURNS TABLE (
    item_id uuid,
    keyword_rank int,
    semantic_rank int,
    score double precision
)
LANGUAGE sql
STABLE
AS $fn$
    WITH
    keyword_hits AS (
        SELECT
            i.id,
            row_number() OVER (
                ORDER BY ts_rank_cd(
                    i.search_vector,
                    websearch_to_tsquery('public.dz_mixed'::regconfig, query_text)
                ) DESC,
                i.created_at DESC,
                i.id
            )::int AS rnk
        FROM items i
        WHERE mode IN ('hybrid', 'keyword')
          AND i.status = 'ready'
          AND i.search_vector @@ websearch_to_tsquery('public.dz_mixed'::regconfig, query_text)
        ORDER BY ts_rank_cd(
            i.search_vector,
            websearch_to_tsquery('public.dz_mixed'::regconfig, query_text)
        ) DESC,
        i.created_at DESC,
        i.id
        LIMIT 50
    ),
    vector_hits AS (
        SELECT
            i.id,
            row_number() OVER (
                ORDER BY i.embedding <=> query_embedding,
                i.created_at DESC,
                i.id
            )::int AS rnk
        FROM items i
        WHERE mode IN ('hybrid', 'vector')
          AND query_embedding IS NOT NULL
          AND i.status = 'ready'
          AND i.embedding IS NOT NULL
        ORDER BY i.embedding <=> query_embedding,
            i.created_at DESC,
            i.id
        LIMIT 50
    ),
    fused AS (
        SELECT
            coalesce(k.id, v.id) AS id,
            k.rnk AS keyword_rank,
            v.rnk AS semantic_rank,
            coalesce(1.0 / (60 + k.rnk), 0.0)
                + coalesce(1.0 / (60 + v.rnk), 0.0) AS score
        FROM keyword_hits k
        FULL OUTER JOIN vector_hits v ON v.id = k.id
        WHERE mode IN ('hybrid', 'keyword', 'vector')
    )
    SELECT
        f.id AS item_id,
        f.keyword_rank,
        f.semantic_rank,
        f.score
    FROM fused f
    JOIN items i ON i.id = f.id
    ORDER BY f.score DESC, i.created_at DESC, i.id
    LIMIT greatest(result_limit, 0)
$fn$
SQL);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::statement('DROP FUNCTION IF EXISTS hybrid_search(text, vector(1024), int, text)');
        DB::statement('DROP INDEX IF EXISTS items_embedding_hnsw');
        DB::statement('DROP INDEX IF EXISTS items_search_vector_gin');
        DB::statement('ALTER TABLE items DROP COLUMN IF EXISTS search_vector');
        DB::statement('DROP TEXT SEARCH CONFIGURATION IF EXISTS public.dz_mixed');
    }
};
