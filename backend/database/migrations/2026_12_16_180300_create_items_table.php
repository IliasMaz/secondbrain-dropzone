<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('items', function (Blueprint $table) {
            $table->uuid('id')->primary()->default(DB::raw('gen_random_uuid()'));
            $table->text('type');
            $table->text('status')->default('pending');
            $table->text('title')->nullable();
            $table->text('source_url')->nullable();
            $table->text('file_path')->nullable();
            $table->text('mime_type')->nullable();
            $table->text('raw_text')->nullable();
            $table->text('summary')->nullable();
            $table->uuid('category_id')->nullable();
            $table->text('error')->nullable();
            $table->timestampsTz();

            // Nullable while pending/processing; no default. Restrict category deletes.
            $table->foreign('category_id')
                ->references('id')
                ->on('categories')
                ->restrictOnDelete();
        });

        DB::statement('ALTER TABLE items ADD COLUMN embedding vector(1024)');

        DB::statement("
            ALTER TABLE items
            ADD CONSTRAINT items_type_check
            CHECK (type IN ('link', 'pdf', 'image', 'audio'))
        ");

        DB::statement("
            ALTER TABLE items
            ADD CONSTRAINT items_status_check
            CHECK (status IN ('pending', 'processing', 'ready', 'failed'))
        ");

        DB::statement("
            ALTER TABLE items
            ADD CONSTRAINT items_link_requires_source_url_check
            CHECK (type <> 'link' OR source_url IS NOT NULL)
        ");

        DB::statement('CREATE INDEX items_created_at_desc_index ON items (created_at DESC)');
        DB::statement('CREATE INDEX items_status_created_at_desc_index ON items (status, created_at DESC)');
        // Supports GET /api/items?category= filtered lists ordered newest-first.
        DB::statement('CREATE INDEX items_category_id_created_at_desc_index ON items (category_id, created_at DESC)');

        DB::statement('
            ALTER TABLE item_tags
            ADD CONSTRAINT item_tags_item_id_foreign
            FOREIGN KEY (item_id) REFERENCES items (id) ON DELETE CASCADE
        ');
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::statement('ALTER TABLE item_tags DROP CONSTRAINT IF EXISTS item_tags_item_id_foreign');
        Schema::dropIfExists('items');
    }
};
