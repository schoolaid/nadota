<?php

namespace SchoolAid\Nadota\Http\DataTransferObjects;

use Illuminate\Support\Collection;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;
use SchoolAid\Nadota\Resource;

class ExportRequestDTO extends IndexRequestDTO
{
    public string $format;
    public ?array $columns;
    public string $filename;

    public function __construct(
        NadotaRequest $request,
        ?Resource $resource,
        ?string $format = null,
        ?array $columns = null,
        ?string $filename = null
    ) {
        parent::__construct($request, $resource);

        $this->format = $format ?? config('nadota.export.default_format', 'excel');
        $this->columns = $columns;
        $this->filename = $filename ?? $this->generateFilename();
    }

    /**
     * Generate default filename based on resource and date.
     */
    protected function generateFilename(): string
    {
        $resourceKey = $this->resource ? $this->resource::getKey() : 'export';
        $date = now()->format('Y-m-d_His');

        return "{$resourceKey}_{$date}";
    }

    /**
     * Get exportable fields based on columns selection or default.
     */
    public function getExportableFields(): array
    {
        $fields = $this->resource->getExportableFields($this->request);

        // If specific columns requested, filter to only those
        if ($this->columns) {
            $fields = $fields->filter(function ($field) {
                return in_array($field->key(), $this->columns);
            })->values();
        }

        return $fields->all();
    }

    /**
     * The index fields plus the exported ones, so a field exported although hidden from the
     * index (exportable()) gets its column selected and its relation loaded. Search, filters
     * and sorting keep using the index fields (getFields()).
     */
    public function getQueryFields(): Collection
    {
        $fields = $this->getFields();
        $keys = $fields->map(fn ($field) => $field->key())->all();

        foreach ($this->getExportableFields() as $field) {
            if (!in_array($field->key(), $keys, true)) {
                $fields->push($field);
            }
        }

        return $fields;
    }

    /**
     * Get headers for export based on fields.
     * Uses the resource's getExportHeaders method which handles translation.
     */
    public function getHeaders(): array
    {
        // Get all headers from resource
        $allHeaders = $this->resource->getExportHeaders($this->request);

        // If specific columns requested, filter to only those
        if ($this->columns) {
            return collect($allHeaders)
                ->filter(fn($label, $key) => in_array($key, $this->columns))
                ->all();
        }

        return $allHeaders;
    }
}
