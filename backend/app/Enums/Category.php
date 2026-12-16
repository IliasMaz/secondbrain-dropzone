<?php

declare(strict_types=1);

namespace App\Enums;

enum Category: string
{
    case Technology = 'technology';
    case Recipes = 'recipes';
    case MoviesTv = 'movies-tv';
    case Ideas = 'ideas';
    case Work = 'work';
    case Personal = 'personal';

    public function label(): string
    {
        return match ($this) {
            self::Technology => 'Technology',
            self::Recipes => 'Recipes',
            self::MoviesTv => 'Movies & TV',
            self::Ideas => 'Ideas',
            self::Work => 'Work',
            self::Personal => 'Personal',
        };
    }

    /**
     * Accept a slug or a label, case-insensitive, after trimming.
     */
    public static function fromAnswer(?string $value): ?self
    {
        if ($value === null) {
            return null;
        }

        $normalized = mb_strtolower(trim($value));
        if ($normalized === '') {
            return null;
        }

        foreach (self::cases() as $case) {
            if ($normalized === $case->value || $normalized === mb_strtolower($case->label())) {
                return $case;
            }
        }

        return null;
    }

    public static function promptList(): string
    {
        return implode(', ', array_map(
            static fn (self $category): string => $category->label(),
            self::cases(),
        ));
    }
}
