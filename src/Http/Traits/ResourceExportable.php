<?php

namespace SchoolAid\Nadota\Http\Traits;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;
use SchoolAid\Nadota\Http\Fields\Field;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;

trait ResourceExportable
{
    /**
     * Whether export is enabled for this resource.
     */
    protected bool $exportEnabled = true;

    /**
     * Allowed export formats for this resource.
     * Defaults to config value if not set.
     */
    protected ?array $allowedExportFormats = null;

    /**
     * Default columns to export.
     * If null, all exportable columns are selected by default.
     * Set to array of field keys to limit default selection.
     */
    protected ?array $defaultExportColumns = null;

    /**
     * Records above which the frontend should warn that the export may be slow (reported as
     * `syncLimit`; not enforced). Unset: nadota.export.sync_limit (1000).
     */
    protected int $syncExportLimit;

    /**
     * Hard cap on the records one export may contain: above it the export answers 422.
     * Unset: nadota.export.max_rows (null = no cap).
     */
    protected ?int $maxExportRows;

    /**
     * Language of the export being written (Field::EXPORT_LOCALE); null = the application's.
     */
    protected ?string $exportLocale = null;

    /**
     * Check if export is enabled for this resource.
     */
    public function isExportEnabled(): bool
    {
        return $this->exportEnabled;
    }

    /**
     * Get allowed export formats.
     */
    public function getAllowedExportFormats(): array
    {
        return $this->allowedExportFormats ?? config('nadota.export.formats', ['excel', 'csv']);
    }

    /**
     * Get sync export limit.
     */
    public function getSyncExportLimit(): int
    {
        return isset($this->syncExportLimit)
            ? $this->syncExportLimit
            : (int) config('nadota.export.sync_limit', 1000);
    }

    /**
     * Get the maximum number of records one export may contain (null: no cap).
     */
    public function getMaxExportRows(): ?int
    {
        if (isset($this->maxExportRows)) {
            return $this->maxExportRows;
        }

        $configured = config('nadota.export.max_rows');

        return $configured === null || $configured === '' ? null : (int) $configured;
    }

    /**
     * Get default export columns.
     * Returns null if all columns should be selected by default.
     */
    public function getDefaultExportColumns(): ?array
    {
        return $this->defaultExportColumns;
    }

    /**
     * Get fields that can be exported.
     * By default, uses fields visible on index.
     * Override to customize exportable fields.
     */
    public function getExportableFields(NadotaRequest $request): Collection
    {
        // exportable() brings in a field hidden from the index by its flag, but never one that
        // showWhen()/hideWhen() (or a hidden section) keeps from this request
        return $this->flattenFieldsVisibleForAny(
            $request,
            ['isShowOnIndex'],
            fn ($field) => $field->isShowOnExport($request),
            sectionByConditions: true,
        )
            ->filter(fn($field) => $this->isFieldExportable($field));
    }

    /**
     * Determine if a field should be exportable.
     * Override to add custom logic.
     */
    protected function isFieldExportable($field): bool
    {
        // Check if field is explicitly marked as exportable
        if (method_exists($field, 'isExportable') && $field->isExportable()) {
            return true;
        }

        // Exclude relationship fields by default (can be overridden)
        if ($field->isRelationship()) {
            // Allow BelongsTo as it's a single value
            if (method_exists($field, 'isBelongsTo') && $field->isBelongsTo()) {
                return true;
            }

            // Allow MorphTo as it's a single value
            if (method_exists($field, 'isMorphTo') && $field->isMorphTo()) {
                return true;
            }

            // Allow HasOne as it's a single value
            if (method_exists($field, 'isHasOne') && $field->isHasOne()) {
                return true;
            }

            // Allow the other single-value relations (HasOneThrough, MorphOne)
            if (method_exists($field, 'exportsAsSingleValue') && $field->exportsAsSingleValue()) {
                return true;
            }

            return false;
        }

        return true;
    }

    /**
     * Get custom headers for export.
     * Override to customize column headers.
     *
     * @return array<string, string> [field_key => header_label]
     */
    public function getExportHeaders(NadotaRequest $request): array
    {
        return $this->getExportableFields($request)
            ->mapWithKeys(fn($field) => [$field->key() => $this->translateExportHeader($field->getName())])
            ->all();
    }

    /**
     * Translate export header label.
     * Override to customize translation logic.
     */
    protected function translateExportHeader(string $label): string
    {
        return (string) __($label);
    }

    /**
     * Transform a model instance for export.
     * Override to customize row data.
     *
     * @param Model $model
     * @param NadotaRequest $request
     * @param array $fields Exportable fields
     * @return array
     */
    public function transformForExport(Model $model, NadotaRequest $request, array $fields): array
    {
        $row = [];
        $this->exportLocale = $request->attributes->get(Field::EXPORT_LOCALE);

        foreach ($fields as $field) {
            // Use resolveForExport for export-specific transformations (e.g., Select value -> label)
            $value = $field->resolveForExport($request, $model, $this);
            $row[$field->key()] = $this->formatExportValue($value, $field);
        }

        return $row;
    }

    /**
     * Format a value for export.
     * Override to customize value formatting.
     */
    protected function formatExportValue(mixed $value, $field): mixed
    {
        // Handle null
        if ($value === null) {
            return '';
        }

        // Handle arrays/objects
        if (is_array($value) || is_object($value)) {
            return json_encode($value);
        }

        // Handle booleans
        if (is_bool($value)) {
            return $this->exportYesNo($value);
        }

        return $value;
    }

    /**
     * «Yes» / «No» in the language of the export (nadota::export.yes and .no).
     */
    protected function exportYesNo(bool $value): string
    {
        $key = 'nadota::export.' . ($value ? 'yes' : 'no');
        $text = __($key, [], $this->exportLocale);

        return is_string($text) && $text !== '' && $text !== $key ? $text : ($value ? 'Yes' : 'No');
    }

    /**
     * Get export format extensions mapping.
     */
    protected function getExportFormatExtensions(): array
    {
        return [
            'excel' => 'xlsx',
            'csv' => 'csv',
        ];
    }

    /**
     * Get allowed formats with their extensions.
     */
    public function getAllowedExportFormatsWithExtensions(): array
    {
        $extensions = $this->getExportFormatExtensions();
        $formats = $this->getAllowedExportFormats();

        return collect($formats)->map(function ($format) use ($extensions) {
            return [
                'format' => $format,
                'extension' => $extensions[$format] ?? $format,
            ];
        })->all();
    }

    /**
     * Get export configuration for frontend.
     */
    public function getExportConfig(NadotaRequest $request): array
    {
        $defaultColumns = $this->getDefaultExportColumns();

        $prefix = config('nadota.api.prefix', 'nadota-api');

        return [
            'enabled' => config('nadota.export.enabled', true) && $this->isExportEnabled() && $this->authorizedTo($request, 'export'),
            'url' => "/{$prefix}/{$this::getKey()}/resource/export",
            'formats' => $this->getAllowedExportFormatsWithExtensions(),
            'syncLimit' => $this->getSyncExportLimit(),
            'maxRows' => $this->getMaxExportRows(),
            'defaultColumns' => $defaultColumns,
            'columns' => $this->getExportableFields($request)
                ->map(function ($field) use ($defaultColumns) {
                    $key = $field->key();
                    return [
                        'key' => $key,
                        'label' => $this->translateExportHeader($field->getName()),
                        'selected' => $defaultColumns === null || in_array($key, $defaultColumns),
                    ];
                })
                ->values()
                ->all(),
        ];
    }
}
