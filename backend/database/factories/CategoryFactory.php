<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\Category as CategorySlug;
use App\Models\Category;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Category>
 */
class CategoryFactory extends Factory
{
    protected $model = Category::class;

    public function definition(): array
    {
        $category = fake()->unique()->randomElement(CategorySlug::cases());

        return [
            'slug' => $category->value,
            'name' => $category->label(),
        ];
    }
}
