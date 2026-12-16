<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Locked PO category list for the POC.
     *
     * @var list<array{slug: string, name: string}>
     */
    private const CATEGORIES = [
        ['slug' => 'technology', 'name' => 'Technology'],
        ['slug' => 'recipes', 'name' => 'Recipes'],
        ['slug' => 'movies-tv', 'name' => 'Movies & TV'],
        ['slug' => 'ideas', 'name' => 'Ideas'],
        ['slug' => 'work', 'name' => 'Work'],
        ['slug' => 'personal', 'name' => 'Personal'],
    ];

    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('categories', function (Blueprint $table) {
            $table->uuid('id')->primary()->default(DB::raw('gen_random_uuid()'));
            $table->string('slug');
            $table->string('name');
            $table->timestampsTz();

            $table->unique('slug');
        });

        DB::statement("ALTER TABLE categories ADD CONSTRAINT categories_slug_format_check CHECK (slug ~ '^[a-z0-9-]+$')");

        $now = now();
        DB::table('categories')->insert(array_map(
            fn (array $category): array => [
                'slug' => $category['slug'],
                'name' => $category['name'],
                'created_at' => $now,
                'updated_at' => $now,
            ],
            self::CATEGORIES,
        ));
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('categories');
    }
};
