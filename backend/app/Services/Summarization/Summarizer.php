<?php

declare(strict_types=1);

namespace App\Services\Summarization;

interface Summarizer
{
    public function summarize(string $text, ?string $title = null): SummaryDraft;
}
