<?php

declare(strict_types=1);

use App\Enums\Category;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * TEMPORARY stand-in for SCRUM-18.
 *
 * Dimitra owns the canonical `categories` and `items` migrations (and the
 * queue tables, which already exist in the Laravel skeleton). Drop this file
 * when rebasing onto SCRUM-18. It exists so the pipeline and its tests can
 * resolve a category slug to `categories.id` before that migration lands.
 *
 * `items.category_id` is nullable and has no database default.
 */
return new class extends Migration
{
    public function up(): void
    {
        $driver = Schema::getConnection()->getDriverName();

        if ($driver === 'pgsql') {
            DB::statement('CREATE EXTENSION IF NOT EXISTS vector');
        }

        Schema::create('categories', function (Blueprint $table): void {
            $table->id();
            $table->string('slug')->unique();
            $table->timestamps();
        });

        $now = now();
        foreach (Category::cases() as $category) {
            DB::table('categories')->insert([
                'slug' => $category->value,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        Schema::create('items', function (Blueprint $table) use ($driver): void {
            $table->id();
            $table->string('type');
            $table->string('status')->default('pending');
            $table->text('error')->nullable();
            $table->text('source_url')->nullable();
            $table->text('file_path')->nullable();
            $table->string('title')->nullable();
            $table->longText('raw_text')->nullable();
            $table->text('summary')->nullable();
            $table->foreignId('category_id')->nullable()->constrained('categories');
            $table->json('tags')->nullable();

            if ($driver === 'pgsql') {
                $table->vector('embedding', 1024)->nullable();
            } else {
                // sqlite (local tests) cannot store a pgvector column. The cast
                // still reads and writes the same textual vector literal.
                $table->longText('embedding')->nullable();
            }

            $table->timestamps();
        });

        if ($driver === 'pgsql') {
            DB::statement("alter table items add constraint items_status_check check (status in ('pending', 'processing', 'ready', 'failed'))");
            DB::statement("alter table items add constraint items_type_check check (type in ('link', 'image', 'audio', 'pdf'))");
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('items');
        Schema::dropIfExists('categories');
    }
};
