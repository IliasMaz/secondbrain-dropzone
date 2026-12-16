<?php

declare(strict_types=1);

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreItemRequest extends FormRequest
{
    /**
     * Accepted upload MIME types: PDF, images, and audio. Notes are out of scope.
     *
     * @var list<string>
     */
    public const FILE_MIME_TYPES = [
        'application/pdf',
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/gif',
        'audio/mpeg',
        'audio/wav',
        'audio/x-wav',
        'audio/mp4',
        'audio/webm',
        'video/webm',
        'audio/ogg',
        'audio/aac',
        'audio/x-m4a',
    ];

    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $maxKilobytes = max(1, (int) config('services.uploads.max_kilobytes', 20480));

        return [
            'url' => ['required_without:file', 'prohibits:file', 'nullable', 'url', 'max:2048'],
            'file' => [
                'required_without:url',
                'prohibits:url',
                'nullable',
                'file',
                'max:'.$maxKilobytes,
                'mimetypes:'.implode(',', self::FILE_MIME_TYPES),
            ],
        ];
    }
}
