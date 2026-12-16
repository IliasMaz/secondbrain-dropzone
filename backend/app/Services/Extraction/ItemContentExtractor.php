<?php

declare(strict_types=1);

namespace App\Services\Extraction;

use App\Enums\ItemType;
use App\Models\Item;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

final class ItemContentExtractor
{
    public function __construct(
        private readonly WebPageReader $webPages,
        private readonly PdfTextReader $pdfs,
        private readonly ImageTextReader $images,
        private readonly AudioTranscriber $audio,
    ) {}

    public function extract(Item $item): ExtractedContent
    {
        return match ($item->type) {
            ItemType::Link => $this->webPages->read((string) $item->source_url),
            ItemType::Pdf => new ExtractedContent($this->pdfs->read($this->absolutePath($item))),
            ItemType::Image => new ExtractedContent($this->images->read($this->absolutePath($item))),
            ItemType::Audio => new ExtractedContent($this->audio->transcribe($this->absolutePath($item))),
        };
    }

    private function absolutePath(Item $item): string
    {
        if (! is_string($item->file_path) || $item->file_path === '') {
            throw new RuntimeException('The item has no stored file.');
        }

        return Storage::disk('uploads')->path($item->file_path);
    }
}
