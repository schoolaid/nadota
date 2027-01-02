# Exports

Stream a resource's records to CSV or Excel, honoring the active search, filters, and sorting, with selectable columns.

Export is enabled by default on every resource via the `ResourceExportable` trait. The frontend fetches an export configuration, then hits the export endpoint with a chosen format and optional column selection. Records are loaded in chunks; CSV is streamed row by row, XLSX is built in memory (see [Size and memory](#size-and-memory)).

## Quick start

Export is on by default — no setup required. The endpoint reuses the same query pipeline as the index, so the search (under the resource's search key, `globalSearch` by default), `filters` and `sortField`/`sortDirection` query parameters apply to the export:

```http
GET /nadota-api/users/resource/export?format=csv
```

The response is a streamed download (`Content-Disposition: attachment`). With no `filename`, the default is `<resourceKey>_<Y-m-d_His>` plus the format extension.

## Supported formats

Two exporters ship with the package:

| Format | Exporter | Extension | Content type |
|--------|----------|-----------|--------------|
| `excel` (default) | `ExcelExporter` | `.xlsx` | `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` |
| `csv` | `CsvExporter` | `.csv` | `text/csv; charset=UTF-8` |

Defaults come from `config/nadota.php`:

```php
'export' => [
    'enabled'        => env('NADOTA_EXPORT_ENABLED', true),
    'formats'        => ['excel', 'csv'],
    'default_format' => 'excel',
    'sync_limit'     => env('NADOTA_EXPORT_SYNC_LIMIT', 1000),
    'max_rows'       => env('NADOTA_EXPORT_MAX_ROWS'),   // null = no cap
    'chunk_size'     => env('NADOTA_EXPORT_CHUNK_SIZE', 500),
],
```

| Key | Effect |
|-----|--------|
| `enabled` | Global switch: `false` makes every export answer 403 and `/export/config` report `enabled: false`, whatever the resource says. |
| `formats`, `default_format` | Allowed formats and the one used when the request names none. |
| `sync_limit` | Default of `getSyncExportLimit()`, reported as `syncLimit` (informational: the frontend may warn above it; nothing is refused). |
| `max_rows` | Default of `getMaxExportRows()`: an export with more records answers 422 before streaming. `null` (default) = no cap. |
| `chunk_size` | Records loaded per query while streaming. |

The CSV exporter writes a UTF-8 BOM by default (for Excel compatibility) and uses `,` / `"` as delimiter/enclosure. The Excel exporter bold-styles and freezes the header row and auto-sizes columns.

## Configuring a resource

The `ResourceExportable` trait exposes properties you can override on your resource:

```php
class UserResource extends Resource
{
    protected bool $exportEnabled = true;

    // Limit formats for this resource (defaults to config('nadota.export.formats'))
    protected ?array $allowedExportFormats = ['csv'];

    // Default selected columns (null = all exportable columns selected)
    protected ?array $defaultExportColumns = ['name', 'email'];

    // Threshold reported as syncLimit (informational); unset = config('nadota.export.sync_limit')
    protected int $syncExportLimit = 1000;

    // Hard cap on the records of one export (422 above it); unset = config('nadota.export.max_rows')
    protected ?int $maxExportRows = 5000;
}
```

| Property / method | Purpose |
|-------------------|---------|
| `$exportEnabled` / `isExportEnabled()` | Toggle export for the resource |
| `$allowedExportFormats` / `getAllowedExportFormats()` | Restrict formats (falls back to config) |
| `$defaultExportColumns` / `getDefaultExportColumns()` | Pre-selected columns; `null` = all |
| `$syncExportLimit` / `getSyncExportLimit()` | Reported in the config payload (`syncLimit`); falls back to config |
| `$maxExportRows` / `getMaxExportRows()` | Refuse larger exports with 422 (`maxRows`); falls back to config |

### Which fields are exported

`getExportableFields()` selects fields that are shown on index or explicitly marked exportable, then filters with `isFieldExportable()`:

- Non-relationship fields are exportable.
- Relationship fields are excluded **except** single-value relations: `BelongsTo`, `MorphTo`, `HasOne`, `HasOneThrough` and `MorphOne` (exported as the related record's label, from the field's related resource — for `MorphTo`, from the resource of the target's type).
- A field explicitly marked exportable is always included. To-many relations (`HasMany`, `HasManyThrough`, `BelongsToMany`, `MorphMany`, `MorphToMany`, `MorphedByMany`) export the related items joined with `exportSeparator()` (default `, `), ordered by the related key, using `exportUsing($attribute)`, the display attribute or a guessed one (`name`, `title`, …), limited per record by `exportLimit($n)`. They are eager-loaded once per chunk, not queried per row.
- A field hidden from the index but marked `exportable()` gets its column selected and its relation loaded like an index field. `exportable()` overrides only the plain `showOnIndex` flag: a field `showWhen()` / `hideWhen()` hides from the user (or inside a section hidden that way), or whose `showOnIndex` is a callback that says no, is not exported.

Override these methods to customize. Row values come from each field's `resolveForExport()` (so, e.g., a `Select` exports its label, not its raw value), then `formatExportValue()` normalizes them: `null` → `''`, arrays/objects → JSON, booleans → `nadota::export.yes` / `.no` (`Yes`/`No`, `Sí`/`No`).

The label of a `Select` or `Status` is translated with `__()`, like the headers, unless the field uses `withoutTranslation()`. A label without a translation is written as it is, and so is a value without an option. Labels, yes and no use the language the export was asked in, also when the rows are written after the application has changed it (`Field::EXPORT_LOCALE`, a request attribute).

Headers come from `getExportHeaders()`, which runs each field name through `translateExportHeader()` (Laravel `__()` translation). Override either to customize labels.

## Endpoints

Routes live under the API prefix (`nadota-api` by default) within the `{resourceKey}/resource` group. Both require the `viewAny` ability; the export itself also requires the `export` ability (a policy without `export()` allows it), the same one `/export/config` reports as `enabled`. See [API routes](../api/routes.md).

### Export config

```http
GET /nadota-api/{resourceKey}/resource/export/config
```

```json
{
  "data": {
    "enabled": true,
    "url": "/nadota-api/users/resource/export",
    "formats": [
      { "format": "excel", "extension": "xlsx" },
      { "format": "csv", "extension": "csv" }
    ],
    "syncLimit": 1000,
    "maxRows": null,
    "defaultColumns": ["name", "email"],
    "columns": [
      { "key": "name", "label": "Name", "selected": true },
      { "key": "email", "label": "Email", "selected": true },
      { "key": "created_at", "label": "Created At", "selected": false }
    ]
  }
}
```

`enabled` reflects `nadota.export.enabled`, `isExportEnabled()` and the `export` ability. Each column's `selected` flag is `true` when `defaultColumns` is `null` (all) or the key is listed.

### Export

```http
GET /nadota-api/{resourceKey}/resource/export?format=csv&columns[]=name&columns[]=email&filename=my-users
```

| Parameter | Type | Default | Notes |
|-----------|------|---------|-------|
| `format` | string | config default (`excel`) | Must be in the resource's allowed formats |
| `columns` | array | all exportable | Subset of field keys to include |
| `filename` | string | `<key>_<timestamp>` | Without extension, at most 200 characters. Sent as one quoted `filename` parameter (quotes escaped, control characters and `/` `\` replaced); a non-ASCII name adds `filename*=UTF-8''…` next to an ASCII fallback |

Plus any index query parameters (the search key — `globalSearch` by default —, filters, sorting) — they flow through the `BuildQuery → ApplySearch → ApplyFilters → ApplySorting` pipeline (no pagination), so the export matches what the user is viewing.

Rows are sorted by the requested (or default) sort and then by the primary key, so the chunks never repeat or skip a record when the sort column has ties.

Error responses:

- `403` — export disabled globally or for the resource (`Export is not enabled for this resource.`), or the `viewAny` or `export` ability is denied.
- `422` — disallowed format (`Export format '<format>' is not allowed. Allowed formats: ...`); an allowed format with no exporter registered for it (`No exporter is available for the format '<format>'.`; until 2.1.6 a `500`); `columns` not a list of keys or `filename` not a string (validation `errors`); no requested column can be exported (`None of the requested columns can be exported.`); more records than `getMaxExportRows()` (`Too many records to export (<n>); the limit is <max>. …`).

The `message` of those refusals is translated in the request locale (`app()->getLocale()`; the panel shows it when an export fails). The package ships `en` and `es` in `lang/{locale}/export.php`; another locale falls back to `fallback_locale`. An application changes a text in `lang/vendor/nadota/{locale}/export.php` (`--tag="nadota-lang"`, see [Installation](../getting-started/installation.md)):

| Key (`nadota::export.…`) | Parameters | `en` |
|---|---|---|
| `not_enabled` (403) | — | `Export is not enabled for this resource.` |
| `format_not_allowed` | `:format`, `:allowed` (comma separated) | `Export format ':format' is not allowed. Allowed formats: :allowed` |
| `no_exporter` | `:format` | `No exporter is available for the format ':format'.` |
| `no_exportable_columns` | — | `None of the requested columns can be exported.` |
| `too_many_records` | `:count`, `:limit` | `Too many records to export (:count); the limit is :limit. Narrow the search or the filters.` |

Cell values that a spreadsheet would evaluate as a formula are neutralised: in XLSX a string starting with `=` is written as text, and in CSV a cell starting with `=`, `+`, `-`, `@`, a tab or a carriage return gets a leading `'` (numbers such as `-5` are kept).

## Size and memory

`ResourceExportService` builds a `LazyCollection` that pages through the query in chunks of `nadota.export.chunk_size` (500), re-running the eager-load constraints per chunk (and loading the exported to-many relations once per chunk) to avoid N+1 queries. Both exporters answer a `StreamedResponse`:

- **CSV** writes each row to `php://output` as it is produced: memory stays flat whatever the row count.
- **XLSX** is built with PhpSpreadsheet, which keeps the whole workbook in memory before writing it (it has no streaming writer): memory grows with rows × columns. For large tables set `max_rows` (globally or per resource) and/or offer CSV only (`$allowedExportFormats = ['csv']`).

## Registering a custom exporter

`ResourceExportService::registerExporter($format, $exporterClass)` adds a format at runtime (the service is a singleton: register it in a provider's `boot()`, e.g. `app(ResourceExportInterface::class)->registerExporter('pdf', PdfExporter::class)`), and the format must also be allowed (`nadota.export.formats` or `$allowedExportFormats`). An allowed format without a registered exporter answers `422` (`nadota::export.no_exporter`). Custom exporters implement `SchoolAid\Nadota\Contracts\ExporterInterface`:

```php
public function export(LazyCollection $data, array $headers, string $filename): Response;
public function getContentType(): string;
public function getExtension(): string;
```

Extending `AbstractExporter` gives you `streamResponse()` (with a safe `Content-Disposition`), `formatRow()` and `looksLikeFormula()`.

## Roadmap items not implemented

The roadmap at `docs/export-feature-roadmap.md` describes features that are **not** part of the current implementation:

- **PDF export** (`PdfExporter`, `barryvdh/laravel-dompdf`) — only `csv` and `excel` exist.
- **Asynchronous / queued exports** (`ProcessExportJob`, "export queued" responses) — all exports run synchronously and stream directly. The `sync_limit` / `syncExportLimit` value is surfaced in the config payload but is not enforced server-side; `max_rows` is the hard cap.

## Related

- [Authorization](authorization.md) — the `viewAny`/`export` abilities
- [Resources](resources.md) — field visibility that drives exportable columns
- [API routes](../api/routes.md), [API responses](../api/responses.md)
