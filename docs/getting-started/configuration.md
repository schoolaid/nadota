# Configuration

Reference for `config/nadota.php`. Publish it with `--tag="nadota-config"` (see [Installation](installation.md)). The config is also merged automatically, so you only need to publish the keys you want to override.

## Core

```php
'path_resources' => 'app/Nadota',    // directory scanned for Resource classes
'middlewares'    => ['api', 'auth'], // middleware applied to Nadota routes
```

| Key | Default | Description |
|-----|---------|-------------|
| `path_resources` | `app/Nadota` | Directory scanned (recursively) for `*Resource.php` files. Relative to `base_path()`, or absolute. A directory that does not exist yet registers nothing, so a fresh install boots. The class is read from each file's `namespace` and `class` declaration, so any PSR-4 mapping works; abstract classes are skipped. Discovery runs on every boot (it is not cached). |
| `middlewares` | `['api', 'auth']` | Middleware stack applied to the protected routes (everything except the public `GET /options`, which always uses `['api']`). `auth` uses the app's default guard; replace it with yours (e.g. `auth:sanctum`) when you publish the config. **Without an auth middleware the menu and the CRUD of every resource without a policy are served to guests.** *(Default `['api']` before 1.6.0.)* |

> Removed in the next release: `path`, `namespace` and `key_resources_cache`. Nothing read them (discovery was never cached); leaving them in a published file is harmless.

## API & frontend prefixes

```php
'api'      => ['prefix' => 'nadota-api'],   // REST/JSON API prefix
'frontend' => ['prefix' => 'resources'],     // frontend (SPA) route prefix
```

| Key | Default | Description |
|-----|---------|-------------|
| `api.prefix` | `nadota-api` | Prefix the routes are mounted on **and** of every API URL handed to the frontend (menu `apiUrl`, relation, option, action-event and export URLs). All endpoints in [api/routes.md](../api/routes.md) live under it. |
| `frontend.prefix` | `resources` | Prefix of the SPA links (`frontendUrl` in the menu and in relation items). |

> `api.prefix` is the only API prefix key. Before this release the routes read an undeclared `nadota.prefix` and the export URL an undeclared `nadota.api_prefix`; set `api.prefix` instead.

## Filters

```php
'filters' => [
    'boolean' => [
        'true_label'  => 'Sí',
        'false_label' => 'No',
    ],
],
```

| Key | Default | Description |
|-----|---------|-------------|
| `filters.boolean.true_label` / `false_label` | `Sí` / `No` | Labels of the true/false options of boolean and checkbox filters. Point them at i18n keys if your frontend translates option labels. |

## Fields

The `fields` array names the frontend component each field class reports in its `component` key (the SPA picks the control to render by it). Only `component` is read, plus `max_size` for the upload fields; the field `type` comes from the `FieldType` enum and is not configurable. Every default equals the fallback hard-coded in the field class, so a key you leave out behaves the same.

```php
'fields' => [
    'input'       => ['component' => 'FieldText'],   // Input and any field without its own key
    'select'      => ['component' => 'FieldSelect'],
    'file'        => ['component' => 'FieldFile', 'max_size' => 10 * 1024 * 1024],
    'image'       => ['component' => 'FieldImage', 'max_size' => 5 * 1024 * 1024],
    'multi_image' => ['component' => 'FieldMultiImage', 'max_size' => 5 * 1024 * 1024],
    'belongsTo'   => ['component' => 'FieldBelongsTo'],
    // ...one entry per field / relation class (see config/nadota.php)
],
```

| Key | Default | Description |
|-----|---------|-------------|
| `fields.<name>.component` | `Field<Name>` | Component name sent in the field payload. Keys follow the field: `input`, `number`, `rich_text`, `variableText`, `checkboxList`, `hasOneThrough`, `morphedByMany`… |
| `fields.file.max_size` | `10485760` (10 MB) | Default max upload size, in bytes, of `File`. |
| `fields.image.max_size` | `5242880` (5 MB) | Default max upload size, in bytes, of `Image`. |
| `fields.multi_image.max_size` | `5242880` (5 MB) | Default max upload size per image, in bytes, of `MultiImage`. |

> Removed in the next release: the `type` entries and `fields.text` (never read: `Input` reads `fields.input`).

See the [Fields reference](../fields/README.md) for the full catalog of field classes.

## Action Events

Controls audit logging. See the [Action Events guide](../guides/action-events.md).

```php
'action_events' => [
    'enabled'         => env('NADOTA_TRACK_ACTIONS', true),
    'system_user_id'  => env('NADOTA_SYSTEM_USER_ID', null), // user id for unauthenticated actions
    'exclude_fields'  => ['password', 'remember_token', 'api_token', 'token', 'secret', 'api_key', 'private_key'],
    'track_fields'    => true,
    'track_original'  => true,
    'track_changes'   => true,
    'dispatch_events' => env('NADOTA_DISPATCH_ACTION_EVENTS', true), // fire ActionLogged events
    'queue'           => env('NADOTA_ACTION_EVENTS_QUEUE', false),   // log asynchronously
    'queue_name'      => env('NADOTA_ACTION_EVENTS_QUEUE_NAME', 'default'),
],
```

| Key | Default | Description |
|-----|---------|-------------|
| `enabled` | `true` | Master switch for audit logging. |
| `system_user_id` | `null` | User id attributed to actions with no authenticated user (jobs, registrations, console). `null` allows a null `user_id`. |
| `exclude_fields` | sensitive keys | Field names stripped before logging. |
| `track_fields` / `track_original` / `track_changes` | `true` | Which payload columns are recorded. A disabled one is stored empty: `fields` as `[]`, `original` and `changes` as `null`. |
| `dispatch_events` | `true` | Dispatch the `ActionLogged` event for external listeners. |
| `queue` / `queue_name` | `false` / `default` | Log via a queued job instead of synchronously. |

The table name is always `action_events`.

## Export

Controls CSV/Excel exports. See the [Exports guide](../guides/exports.md).

```php
'export' => [
    'enabled'        => env('NADOTA_EXPORT_ENABLED', true),
    'formats'        => ['excel', 'csv'],
    'default_format' => 'excel',
    'sync_limit'     => env('NADOTA_EXPORT_SYNC_LIMIT', 1000),
    'max_rows'       => env('NADOTA_EXPORT_MAX_ROWS'),
    'chunk_size'     => env('NADOTA_EXPORT_CHUNK_SIZE', 500),
],
```

| Key | Default | Description |
|-----|---------|-------------|
| `enabled` | `true` | Global export switch: `false` answers 403 on every export and reports `enabled: false`. |
| `formats` | `['excel', 'csv']` | Available formats. PDF/async are **not** implemented in `1.6.1`. |
| `default_format` | `excel` | Format used when the request omits one. |
| `sync_limit` | `1000` | Default of `getSyncExportLimit()`, surfaced as `syncLimit` in the export config payload; informational, not enforced. |
| `max_rows` | `null` | Default of `getMaxExportRows()`: an export with more records answers 422. `null` = no cap. |
| `chunk_size` | `500` | Records loaded per query while streaming an export. |

## Related

- [Installation](installation.md)
- [Architecture](../internals/architecture.md)
