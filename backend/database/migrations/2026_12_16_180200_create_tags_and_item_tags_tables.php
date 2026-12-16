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
        Schema::create('tags', function (Blueprint $table) {
            $table->uuid('id')->primary()->default(DB::raw('gen_random_uuid()'));
            $table->string('name');
            $table->timestampsTz();
        });

        DB::statement('CREATE UNIQUE INDEX tags_name_normalized_unique ON tags (lower(trim(name)))');

        Schema::create('item_tags', function (Blueprint $table) {
            $table->uuid('item_id');
            $table->uuid('tag_id');
            $table->primary(['item_id', 'tag_id']);
            $table->index('tag_id');
        });

        // item_id FK is added after the items table exists.
        DB::statement('
            ALTER TABLE item_tags
            ADD CONSTRAINT item_tags_tag_id_foreign
            FOREIGN KEY (tag_id) REFERENCES tags (id) ON DELETE CASCADE
        ');
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('item_tags');
        Schema::dropIfExists('tags');
    }
};
