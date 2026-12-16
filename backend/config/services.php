<?php

declare(strict_types=1);

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'api' => [
        'token' => env('API_TOKEN'),
    ],

    'ollama' => [
        'url' => env('OLLAMA_URL', 'http://127.0.0.1:11434'),
        'llm_model' => env('OLLAMA_LLM_MODEL', ''),
        'embed_model' => env('OLLAMA_EMBED_MODEL', 'bge-m3'),
    ],

    'whisper' => [
        'url' => env('WHISPER_URL', ''),
    ],

    'ocr' => [
        'langs' => env('OCR_LANGS', 'ell+eng'),
    ],

    'uploads' => [
        'max_kilobytes' => (int) env('UPLOAD_MAX_KILOBYTES', 20480),
    ],

    'embed' => [
        'dimensions' => 1024,
        'max_chars' => (int) env('EMBED_MAX_CHARS', 6000),
    ],

    'embedding' => [
        'provider' => env('EMBEDDING_PROVIDER', 'fake'),
    ],

];
