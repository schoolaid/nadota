# Audit — Exports

Functional audit of CSV/XLSX exports. First written against Nadota 1.3.0 (2026-11-02); **checked
again against the code on 2026-11-28** (1.7.1 plus the `audit/ops` fixes, i.e. Unreleased). Issues are
described in full in [`docs/testing/findings/audit.md`](../testing/findings/audit.md) and
[`ops.md`](../testing/findings/ops.md). HTTP tests live in `tests/Feature/Http/Export`; service and exporter
tests in `tests/Unit/Export`.

## Purpose

Let a user download what the index shows (same search, filters and sort, no pagination) as CSV or
XLSX, with selectable columns.

## Pieces

| Piece | File | Role |
|-------|------|------|
| Routes | `routes/api.php:23-24` | `GET /{resourceKey}/resource/export`, `GET /{resourceKey}/resource/export/config` |
| Controller | `src/Http/Controllers/ExportController.php` | `export()` → `ResourceExportInterface::handle()`; `config()` → `viewAny` + `Resource::getExportConfig()` |
| Service | `src/Http/Services/ResourceExportService.php` | Authorization, switches, input validation, query pipeline, row cap, lazy paging, exporter dispatch |
| DTO | `src/Http/DataTransferObjects/ExportRequestDTO.php` | Extends `IndexRequestDTO` with format, columns, filename; `getQueryFields()` adds the exported fields to the query |
| Resource trait | `src/Http/Traits/ResourceExportable.php` | Exportable fields, headers, row transform, value formatting, limits, config payload |
| Exporters | `src/Http/Services/Exporters/{AbstractExporter,CsvExporter,ExcelExporter}.php` | Write the file as a `StreamedResponse`; `contentDisposition()`, `looksLikeFormula()` |
| Field API | `src/Http/Fields/Field.php:438-520, 866` + overrides | `exportable()`, `exportUsing()`, `exportSeparator()`, `exportLimit()`, `resolveForExport()` |
| Relation export traits | `src/Http/Fields/Traits/{ExportsRelatedItems,ExportsRelatedLabel}.php` | to-many labels (eager-loaded per chunk) / single-value labels for HasOneThrough, MorphOne |

`/info` and `/config` also embed `getExportConfig()` (`ResourceIndexController.php:32, 138`).

## Flow

```mermaid
flowchart TD
    A[GET /export?format&columns[]&filename&search/filters/sort] --> B[ExportController ctor: validateResource → 404]
    B --> C[ResourceExportService::handle]
    C --> D["authorized('viewAny'), authorized('export') → 403"]
    D --> E{"config export.enabled && resource->isExportEnabled()?"}
    E -- no --> E1[abort 403]
    E -- yes --> V["validate: columns array of strings, filename string ≤ 200 → 422"]
    V --> F["format = input('format') ?? config('nadota.export.default_format')"]
    F --> G{format in getAllowedExportFormats()?}
    G -- no --> G1[abort 422]
    G -- yes --> H[ExportRequestDTO(request, resource, format, columns, filename)]
    H --> I[Pipeline: BuildQueryPipe → ApplySearchPipe → ApplyFiltersPipe → ApplySortingPipe]
    I --> J["BuildQueryPipe selects / eager-loads getQueryFields():<br/>index fields + exported fields"]
    J --> T["orderBy(qualified primary key) as tiebreaker"]
    T --> K["fields = getExportableFields() filtered by columns[] (none → 422)<br/>headers = getExportHeaders() filtered by columns[]"]
    K --> R{"getMaxExportRows() set and count > it?"}
    R -- yes --> R1[abort 422]
    R -- no --> L["LazyCollection: (clone query)->forPage(page, chunk_size)->get()<br/>→ load(to-many export relations) → transformForExport(model) per row"]
    L --> M{exporter}
    M -- csv --> N[CsvExporter: StreamedResponse, rows written while streaming]
    M -- excel --> O[ExcelExporter: whole workbook built in memory, then streamed]
```

### Which fields are exported

`ResourceExportable::getExportableFields()`:

1. `flattenFields($request)` (sections flattened).
2. keep `isShowOnIndex()` **called without the request** `|| isExportable()` — still open: AUD-016 (fixed on another branch of this audit).
3. keep `isFieldExportable()`: explicitly exportable → yes; relation → only single-value ones: `BelongsTo`,
   `MorphTo`, `HasOne` (`isBelongsTo()` / `isMorphTo()` / `isHasOne()`) and `HasOneThrough`, `MorphOne`
   (`exportsAsSingleValue()`); everything else → yes.

Then `columns[]` (if any) narrows by field key; if nothing is left the export answers 422. Headers are `__($field->getName())`.

### Row values

`transformForExport()` → `$field->resolveForExport($request, $model, $resource)` → `formatExportValue()`:

| Value | Written as |
|-------|------------|
| `null` | `''` |
| array / object | `json_encode()` |
| bool | `nadota::export.yes` / `.no`, in the language the export was asked in |
| anything else | as is; then the exporter neutralises formulas: XLSX writes strings starting with `=` as text, CSV prefixes cells starting with `= + - @`, tab or CR with `'` (numbers kept) |

Field-specific `resolveForExport()`:

| Field | Export value |
|-------|--------------|
| default `Field` | `resolve()` (the index value) |
| `Select`, `Status` | option label, translated unless `withoutTranslation()`; as it is without a translation |
| `Currency` | formatted value |
| `BelongsTo`, `HasOne`, `HasOneThrough`, `MorphOne` | display label of the related model (via the field's related resource) |
| `MorphTo` | `[Type label] label`, the label from the resource of the target's type |
| `HasMany`, `HasManyThrough`, `BelongsToMany`, `MorphMany`, `MorphToMany`, `MorphedByMany` | related values joined by `exportSeparator`, ordered by related key, `exportLimit` per parent; eager-loaded once per chunk; only `null`/`''` dropped |

## Configuration — real effect

| Key | Default | Read by | Real effect |
|-----|---------|---------|-------------|
| `export.enabled` | `env('NADOTA_EXPORT_ENABLED', true)` | `ResourceExportService::handle()`, `getExportConfig()` | `false` → 403 on every export, `enabled: false` in the payload |
| `export.formats` | `['excel', 'csv']` | `getAllowedExportFormats()` | default when the resource leaves `$allowedExportFormats` null |
| `export.default_format` | `'excel'` | `ResourceExportService`, `ExportRequestDTO` | format when the request names none. Not checked against the resource's formats: a resource limited to `['csv']` answers 422 to a request without `format` |
| `export.sync_limit` | `env('NADOTA_EXPORT_SYNC_LIMIT', 1000)` | `getSyncExportLimit()` when `$syncExportLimit` is unset | reported as `syncLimit`; informational, never enforced |
| `export.max_rows` | `env('NADOTA_EXPORT_MAX_ROWS')` (null) | `getMaxExportRows()` when `$maxExportRows` is unset | hard cap: a larger export answers 422 before streaming; reported as `maxRows` |
| `export.chunk_size` | `env('NADOTA_EXPORT_CHUNK_SIZE', 500)` | `ResourceExportService::chunkSize()` | records per query while streaming |
| `api_prefix` (undeclared) | — | `getExportConfig()` | prefix of the `url` in the export config (CORE-001, other area) |

## Per-resource options (`ResourceExportable`)

| Property / method | Default | Effect |
|-------------------|---------|--------|
| `$exportEnabled` / `isExportEnabled()` | `true` | 403 from `/export` when false; `enabled` in the config payload |
| `$allowedExportFormats` / `getAllowedExportFormats()` | `null` → `export.formats` | 422 for other formats; listed in the payload with extensions (`excel` → `xlsx`) |
| `$defaultExportColumns` / `getDefaultExportColumns()` | `null` (all) | `selected` flag per column in the payload only — the endpoint exports all columns unless `columns[]` is sent |
| `$syncExportLimit` / `getSyncExportLimit()` | unset → `export.sync_limit` | reported as `syncLimit`; not enforced |
| `$maxExportRows` / `getMaxExportRows()` | unset → `export.max_rows` | 422 above it; reported as `maxRows` |
| `getExportableFields()`, `isFieldExportable()` | see above | override to choose columns |
| `getExportHeaders()`, `translateExportHeader()` | `__($name)` | override labels |
| `transformForExport()`, `formatExportValue()` | see above | override row/value formatting |
| `getExportFormatExtensions()` | `excel → xlsx`, `csv → csv` | extension list in the payload |
| policy ability `export` | — | 403 from `/export` and `enabled: false` in the payload (a policy without `export()` allows it) |

## Per-field options

```php
HasMany::make('Courses', 'courses', CourseResource::class)
    ->exportable()              // include although relations are excluded / hidden from index
    ->exportUsing('code')       // attribute of each related item (also implies exportable())
    ->exportSeparator(' | ')    // join string (default ', ')
    ->exportLimit(10);          // at most N related items per row (per parent, in the eager load)

URL::make('Website', 'website')->hideFromIndex()->exportable(); // column selected, value exported
```

`exportUsing` / `exportSeparator` / `exportLimit` are only used by the six to-many relations.

## Extension points

### Register a format

```php
use SchoolAid\Nadota\Contracts\ResourceExportInterface;

$this->app->afterResolving(ResourceExportInterface::class, function ($service) {
    $service->registerExporter('json', JsonExporter::class);   // implements ExporterInterface
});

// and allow it, globally or per resource:
config(['nadota.export.formats' => ['excel', 'csv', 'json']]);
protected ?array $allowedExportFormats = ['csv', 'json'];
```

`registerExporter()` mutates the singleton bound in `ServiceBindingServiceProvider`. The payload extension
for an unknown format falls back to the format name unless `getExportFormatExtensions()` is overridden.

### Replace the service

Bind another `ResourceExportInterface` (single method `handle(NadotaRequest): Response`).

### Customise exporters

`CsvExporter::delimiter()`, `enclosure()`, `withoutBom()`; `ExcelExporter::withoutAutoSize()`,
`withoutFreezeHeader()`, `withoutBoldHeaders()`. The service resolves exporters with `app($class)`, so
configure them with `$this->app->bind(CsvExporter::class, fn () => (new CsvExporter())->delimiter(';'))`.

## Response

- CSV: `text/csv; charset=UTF-8`, UTF-8 BOM, `,`/`"`, rows written while the response streams (database
  queries run after the controller returns; an exception mid-stream truncates a 200 response).
- XLSX: workbook built in memory before the response is returned, then written to `php://output`
  (PhpSpreadsheet has no streaming writer; `max_rows` or CSV-only is the guard for large tables).
- `Content-Disposition: attachment; filename="<filename>.<ext>"`: one quoted parameter (quotes escaped,
  control characters and `/` `\` replaced), plus `filename*=UTF-8''…` for a non-ASCII name. Default
  filename `<resourceKey>_<Y-m-d_His>`.
- Rows are ordered by the requested sort, then by the primary key: on MariaDB 12.3, paging 3 000 rows by a
  3-value column in pages of 100 without the tiebreaker returned only 1 862 distinct ids (rows repeated and
  skipped); with it, 3 000.

## Test coverage

| Behaviour | Test |
|-----------|------|
| CSV body, default format, 422 format, 403 disabled, 403 `viewAny` / `export`, `columns[]` + `filename`, search, global switch, sync limit / chunk size from config, hidden exportable column, to-many eager loading and falsy labels, key tiebreaker, `max_rows`, no exportable column | `tests/Unit/Export/ResourceExportServiceTest.php` |
| Request-aware visibility (AUD-016) | same file, skipped (other branch) |
| Formula injection XLSX/CSV, Content-Disposition quoting | `tests/Unit/Export/ExporterHardeningTest.php` |
| Exporters basics, trait defaults, HasOne exportability | `tests/Unit/Export/{CsvExporter,ExcelExporter,ResourceExportable}Test.php` |
| Single-value / to-many relation exports, MorphTo label | `tests/Unit/Fields/Relations/*Test.php` |
| HTTP routes (config, CSV/XLSX, filename, refusals, 422 for bad `columns`) | `tests/Feature/Http/Export/ExportControllerTest.php` |

Fixtures: `tests/Fixtures/Export/AuditExportStudentResource.php` (name, status Select, website hidden but
exportable, email visible on index only to user 7), `DenyExportPolicy.php`.

## Issues

| ID | Summary | Status |
|----|---------|--------|
| [AUD-013](../testing/findings/audit.md#aud-013--export-ignores-the-export-ability-that-exportconfig-reports) | `/export` ignores the `export` ability | fixed (`af36502`) |
| [AUD-014](../testing/findings/audit.md#aud-014--exportenabled-exportsync_limit-exportchunk_size-are-never-read) | Three export config keys are never read | fixed (Unreleased) |
| [AUD-015](../testing/findings/audit.md#aud-015--fields-hidden-from-index-but-exportable-are-exported-empty) | Hidden `exportable()` fields exported empty | fixed (Unreleased) |
| [AUD-016](../testing/findings/audit.md#aud-016--export-evaluates-index-visibility-without-the-request) | Visibility callbacks get `null` instead of the request | open here (persist branch) |
| [AUD-017](../testing/findings/audit.md#aud-017--spreadsheet-formula-injection-in-xlsx-and-csv-exports) | Formula injection | fixed (`af36502`) |
| [AUD-018](../testing/findings/audit.md#aud-018--filename-is-put-into-content-disposition-unescaped) | Unescaped filename in header | fixed (Unreleased) |
| [AUD-019](../testing/findings/audit.md#aud-019--no-size-guard-xlsx-built-fully-in-memory-offset-paging-without-a-tiebreaker) | No size guard, in-memory XLSX, offset paging | fixed: tiebreaker + opt-in `max_rows`; XLSX stays in memory (documented) |
| [AUD-020](../testing/findings/audit.md#aud-020--to-many-exportable-relations-query-once-per-row-and-drop-falsy-values) | To-many relations: N+1, falsy values dropped | fixed (Unreleased) |
| REL-007, REL-008 | MorphTo label from the parent resource; HasManyThrough/HasOneThrough/MorphOne/MorphedByMany exports | fixed (Unreleased) |
| Related | CORE-001 (`api_prefix` in the export URL), `default_format` not checked against the resource formats | open |
