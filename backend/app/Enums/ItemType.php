<?php

declare(strict_types=1);

namespace App\Enums;

enum ItemType: string
{
    case Link = 'link';
    case Image = 'image';
    case Audio = 'audio';
    case Pdf = 'pdf';

    public static function fromMimeType(string $mime): self
    {
        $mime = strtolower(trim($mime));

        return match (true) {
            $mime === 'application/pdf' => self::Pdf,
            $mime === 'video/webm' => self::Audio,
            str_starts_with($mime, 'image/') => self::Image,
            str_starts_with($mime, 'audio/') => self::Audio,
            default => throw new \InvalidArgumentException("Unsupported file type [{$mime}]."),
        };
    }
}
