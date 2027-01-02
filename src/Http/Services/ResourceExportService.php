<?php

namespace SchoolAid\Nadota\Http\Services;

use Illuminate\Support\Facades\Validator;
use Illuminate\Pipeline\Pipeline;
use Illuminate\Support\LazyCollection;
use SchoolAid\Nadota\Contracts\ExporterInterface;
use SchoolAid\Nadota\Contracts\ResourceExportInterface;
use SchoolAid\Nadota\Http\DataTransferObjects\ExportRequestDTO;
use SchoolAid\Nadota\Http\Fields\Field;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;
use SchoolAid\Nadota\Http\Services\Exporters\CsvExporter;
use SchoolAid\Nadota\Http\Services\Exporters\ExcelExporter;
use Symfony\Component\HttpFoundation\Response;

class ResourceExportService implements ResourceExportInterface
{
    /**
     * Available exporters by format.
     */
    protected array $exporters = [
        'excel' => ExcelExporter::class,
        'csv' => CsvExporter::class,
    ];

    /**
     * Handle export request.
     */
    public function handle(NadotaRequest $request): Response
    {
        $request->authorized('viewAny');
        // The same ability /export/config reports as `enabled`: without it the button is hidden,
        // so the endpoint must refuse too. A policy without export() allows it.
        $request->authorized('export');

        $resource = $request->getResource();

        // Validate export is enabled (globally with nadota.export.enabled, and on the resource)
        if (!config('nadota.export.enabled', true) || !$resource->isExportEnabled()) {
            abort(403, __('nadota::export.not_enabled'));
        }

        $request->validate([
            'format' => ['nullable', 'string'],
            'columns' => ['nullable', 'array'],
            'columns.*' => ['string'],
            'filename' => ['nullable', 'string', 'max:200'],
        ]);

        // Validate format
        $format = $request->input('format', config('nadota.export.default_format', 'excel'));
        $allowedFormats = $resource->getAllowedExportFormats();

        if (!in_array($format, $allowedFormats)) {
            abort(422, __('nadota::export.format_not_allowed', [
                'format' => $format,
                'allowed' => implode(', ', $allowedFormats),
            ]));
        }

        // columns is a list of field keys (a scalar would be a TypeError in the DTO)
        Validator::make($request->all(), ['columns' => ['nullable', 'array']])->validate();

        // The language of whoever asks: the rows are written later, while the file is sent
        $request->attributes->set(Field::EXPORT_LOCALE, app()->getLocale());

        // Create export DTO
        $dto = new ExportRequestDTO(
            $request,
            $resource,
            $format,
            $request->input('columns'),
            $request->input('filename')
        );

        // Build query using existing pipes (without pagination)
        $pipes = [
            Pipes\BuildQueryPipe::class,
            Pipes\ApplySearchPipe::class,
            Pipes\ApplyFiltersPipe::class,
            Pipes\ApplySortingPipe::class,
        ];

        /** @var ExportRequestDTO $processedDto */
        $processedDto = app(Pipeline::class)
            ->send($dto)
            ->through($pipes)
            ->thenReturn();

        // Offset paging over a sort that is not unique can repeat or skip rows between chunks
        // (MySQL/PostgreSQL do not keep ties in a stable order): the key breaks the ties.
        $processedDto->query->orderBy($processedDto->modelInstance->getQualifiedKeyName());

        // Get exporter
        $exporter = $this->getExporter($format);

        // Get fields and headers (filtered by selected columns)
        $fields = $dto->getExportableFields();
        $headers = $dto->getHeaders();

        if (empty($fields)) {
            abort(422, __('nadota::export.no_exportable_columns'));
        }

        $this->guardRowCount($processedDto);

        // Create lazy collection for memory efficiency
        $data = $this->createLazyData($processedDto, $fields);

        return $exporter->export($data, $headers, $dto->filename);
    }

    /**
     * Get exporter instance for format.
     *
     * Refuses (422) a format the resource allows (nadota.export.formats or allowedExportFormats)
     * but no exporter is registered for (registerExporter()).
     */
    protected function getExporter(string $format): ExporterInterface
    {
        $exporterClass = $this->exporters[$format] ?? null;

        if (!$exporterClass) {
            abort(422, __('nadota::export.no_exporter', ['format' => $format]));
        }

        return app($exporterClass);
    }

    /**
     * Refuse (422) an export with more records than the resource's getMaxExportRows()
     * (nadota.export.max_rows; no limit by default). Counted before anything is streamed.
     */
    protected function guardRowCount(ExportRequestDTO $dto): void
    {
        $maxRows = $dto->resource->getMaxExportRows();

        if ($maxRows === null) {
            return;
        }

        $count = (clone $dto->query)->toBase()->getCountForPagination();

        if ($count > $maxRows) {
            abort(422, __('nadota::export.too_many_records', ['count' => $count, 'limit' => $maxRows]));
        }
    }

    /**
     * Records loaded per query (nadota.export.chunk_size, 500 by default).
     */
    protected function chunkSize(): int
    {
        return max(1, (int) config('nadota.export.chunk_size', 500));
    }

    /**
     * Create lazy collection from query for memory-efficient export.
     *
     * Uses forPage() chunks instead of cursor() so that the eager-load
     * constraints set by BuildQueryPipe (with/withCount) are executed per
     * batch, eliminating N+1 queries on relation fields. To-many fields
     * (getExportEagerLoads()) are loaded once per chunk too.
     */
    protected function createLazyData(ExportRequestDTO $dto, array $fields): LazyCollection
    {
        $chunkSize = $this->chunkSize();
        $exportEagerLoads = collect($fields)
            ->filter(fn ($field) => method_exists($field, 'getExportEagerLoads'))
            ->flatMap(fn ($field) => $field->getExportEagerLoads())
            ->all();

        return LazyCollection::make(function () use ($dto, $fields, $chunkSize, $exportEagerLoads) {
            $page = 1;

            while (true) {
                // with() replaces the eager load BuildQueryPipe set for the same relation (a
                // relation shown on the index is eager loaded with its index limit), so each
                // to-many relation is queried once per chunk, with the export constraints
                $models = (clone $dto->query)->with($exportEagerLoads)->forPage($page, $chunkSize)->get();

                if ($models->isEmpty()) {
                    break;
                }

                foreach ($models as $model) {
                    yield $dto->resource->transformForExport($model, $dto->request, $fields);
                }

                if ($models->count() < $chunkSize) {
                    break;
                }

                $page++;
            }
        });
    }

    /**
     * Register a custom exporter.
     */
    public function registerExporter(string $format, string $exporterClass): void
    {
        $this->exporters[$format] = $exporterClass;
    }
}
