<?php

namespace SchoolAid\Nadota\Http\Services\Exporters;

use Illuminate\Support\LazyCollection;
use SchoolAid\Nadota\Contracts\ExporterInterface;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

abstract class AbstractExporter implements ExporterInterface
{
    /**
     * Create a streamed response for download.
     */
    protected function streamResponse(string $filename, callable $callback): StreamedResponse
    {
        return new StreamedResponse($callback, 200, [
            'Content-Type' => $this->getContentType(),
            'Content-Disposition' => $this->contentDisposition($filename),
            'Cache-Control' => 'no-cache, no-store, must-revalidate',
            'Pragma' => 'no-cache',
            'Expires' => '0',
        ]);
    }

    /**
     * The attachment Content-Disposition for the file name (without extension). The name comes
     * from the query string: it stays one quoted `filename` parameter (quotes and backslashes
     * escaped, control characters and path separators replaced), and a non-ASCII name adds an
     * RFC 6266 `filename*` next to an ASCII fallback.
     */
    protected function contentDisposition(string $filename): string
    {
        $fullFilename = preg_replace('/[\x00-\x1F\x7F\/\\\\]/', '_', $filename) . '.' . $this->getExtension();
        $fallback = preg_replace('/[^\x20-\x7E]/', '_', $fullFilename);

        $disposition = 'attachment; filename="' . addcslashes($fallback, '"\\') . '"';

        if ($fallback !== $fullFilename) {
            $disposition .= "; filename*=UTF-8''" . rawurlencode($fullFilename);
        }

        return $disposition;
    }

    /**
     * Format a row ensuring all headers are present.
     */
    protected function formatRow(array $row, array $headers): array
    {
        $formatted = [];

        foreach (array_keys($headers) as $key) {
            $formatted[] = $row[$key] ?? '';
        }

        return $formatted;
    }

    /**
     * Whether a spreadsheet would evaluate the cell as a formula when the file is opened
     * (CSV/formula injection): a string starting with = + - @, a tab or a carriage return.
     * Numbers written as text ("-5", "+3.2") are left alone.
     */
    protected function looksLikeFormula(mixed $value): bool
    {
        return is_string($value)
            && $value !== ''
            && in_array($value[0], ['=', '+', '-', '@', "\t", "\r"], true)
            && !is_numeric($value);
    }
}
