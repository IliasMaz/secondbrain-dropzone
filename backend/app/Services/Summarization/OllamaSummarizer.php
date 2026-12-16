<?php

declare(strict_types=1);

namespace App\Services\Summarization;

use App\Enums\Category;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use JsonException;
use RuntimeException;

final class OllamaSummarizer implements Summarizer
{
    public function summarize(string $text, ?string $title = null): SummaryDraft
    {
        $baseUrl = rtrim((string) config('services.ollama.base_url'), '/');
        $model = (string) config('services.ollama.chat_model');

        if ($baseUrl === '' || $model === '') {
            throw new RuntimeException('OLLAMA_BASE_URL and OLLAMA_CHAT_MODEL must be configured.');
        }

        $clipped = mb_substr(trim($text), 0, 12000);
        $hint = $title !== null && trim($title) !== '' ? trim($title) : '(none)';
        $labels = Category::promptList();

        $prompt = <<<PROMPT
You categorize and summarize one captured inbox item.
Reply with JSON only, no markdown, using exactly this shape:
{"title":"string","summary":"2-3 sentences in the content language","category":"one label","tags":["tag"]}
The category must be exactly one of: {$labels}.
Title hint: {$hint}
Content:
{$clipped}
PROMPT;

        $lastCategory = '';
        $lastDraft = null;

        for ($attempt = 1; $attempt <= 2; $attempt++) {
            $decoded = $this->request($baseUrl, $model, $prompt);
            $draftTitle = trim((string) ($decoded['title'] ?? ''));
            $summary = trim((string) ($decoded['summary'] ?? ''));
            $lastCategory = trim((string) ($decoded['category'] ?? ''));

            if ($draftTitle === '' || $summary === '') {
                throw new RuntimeException('The summarizer JSON is missing title or summary.');
            }

            $tags = [];
            foreach ($decoded['tags'] ?? [] as $tag) {
                if (is_string($tag) && trim($tag) !== '') {
                    $tags[] = trim($tag);
                }
            }

            $lastDraft = new SummaryDraft($draftTitle, $summary, $lastCategory, array_values($tags));
            $category = Category::fromAnswer($lastCategory);

            if ($category instanceof Category) {
                return new SummaryDraft($draftTitle, $summary, $category->value, array_values($tags));
            }
        }

        Log::warning('Invalid category from summarizer; falling back to ideas.', [
            'category' => $lastCategory,
        ]);

        return new SummaryDraft(
            $lastDraft->title,
            $lastDraft->summary,
            Category::Ideas->value,
            $lastDraft->tags,
        );
    }

    /**
     * @return array<string, mixed>
     */
    private function request(string $baseUrl, string $model, string $prompt): array
    {
        $response = Http::timeout(60)
            ->acceptJson()
            ->post($baseUrl.'/api/chat', [
                'model' => $model,
                'stream' => false,
                'format' => 'json',
                'messages' => [
                    [
                        'role' => 'user',
                        'content' => $prompt,
                    ],
                ],
            ]);

        $response->throw();

        $content = $response->json('message.content');
        if (! is_string($content) || trim($content) === '') {
            throw new RuntimeException('The summarizer returned an empty response.');
        }

        $content = trim($content);
        $content = preg_replace('/^```(?:json)?\s*|\s*```$/', '', $content) ?? $content;

        try {
            /** @var mixed $decoded */
            $decoded = json_decode($content, true, 512, JSON_THROW_ON_ERROR);
        } catch (JsonException $exception) {
            throw new RuntimeException('The summarizer did not return JSON.', 0, $exception);
        }

        if (! is_array($decoded)) {
            throw new RuntimeException('The summarizer did not return a JSON object.');
        }

        return $decoded;
    }
}
