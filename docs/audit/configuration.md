# Audit — Configuration and service providers

Functional audit of `config/nadota.php` and of what the package registers at boot. First written
against 1.3.0 (2026-11-02); **updated 2026-11-28** against 1.7.1 plus the `audit/menu` fixes
(AUD-031…036, CORE-001, CORE-005, CORE-007), so this page describes the current code. For every key: declared default, who reads it, real effect, and whether
[`docs/getting-started/configuration.md`](../getting-started/configuration.md) documents it correctly.
Issues are described in full in [`docs/testing/findings/audit.md`](../testing/findings/audit.md).
This audit extends CORE-001 (prefix keys) and CORE-007 (`fields.*`) from
[`findings/core.md`](../testing/findings/core.md).

The key inventory below is enforced by `tests/Unit/Config/ConfigurationKeysTest.php`: it scans `src/`
for `config()/safeConfig()/Config::get()` calls on `nadota.*` and fails when a new key is declared but
not read, or read but not declared. The only gap left is the three export keys (AUD-014).

## How the config reaches the code

- `NadotaServiceProvider::register()` calls `mergeConfigFrom(config/nadota.php, 'nadota')` unless the
  configuration is cached, before any provider reads it (AUD-030, fixed in `0bb193d`).
- The merge is **shallow** (Laravel's `array_merge` on the top-level keys): a published file that
  contains `'export' => ['formats' => ['csv']]` loses the package's `export.default_format`, `sync_limit`…
  for that block; readers fall back to their hard-coded defaults. Verified in
  `NadotaServiceProviderTest` › "merges the package defaults under the keys the application did not set".

## Key inventory

Legend for the last column: **yes** = documented and accurate; **partial** = documented, missing an
important caveat; **contradicts** = documented with an effect the code does not have; **no** = not documented.

### Core

| Key | Default | Read by | Real effect | Doc |
|-----|---------|---------|-------------|-----|
| `path_resources` | `'app/Nadota'` | `Providers/ResourceServiceProvider.php` | directory scanned for `*Resource.php`: relative to `base_path()` or absolute; a missing directory registers nothing (AUD-031); the class is read from the file's `namespace`/`class` declaration, so any PSR-4 mapping works (AUD-032) | yes |
| `middlewares` | `['api', 'auth']` | `Providers/RouteServiceProvider.php` | middleware of the protected route group (AUD-012). Public `/options` always uses `['api']` | yes |

Removed: `path`, `namespace` (never read, AUD-035) and `key_resources_cache` (checked, never written,
AUD-033). An application that still has them in a published file is unaffected: nothing reads them.

### Filters

| Key | Default | Read by | Real effect | Doc |
|-----|---------|---------|-------------|-----|
| `filters.boolean.true_label` | `'Sí'` | `Http/Filters/BooleanFilter.php` (as `"nadota.filters.boolean.{$key}"`) | label of the true option of boolean/checkbox filters | yes |
| `filters.boolean.false_label` | `'No'` | same | label of the false option | yes |

### Fields

Every field reads only `nadota.fields.<name>.component` (through `Field::safeConfig()`, which returns
the fallback when the container is unavailable), plus `max_size` for the three upload fields. The `type`
sent to the frontend comes from the `FieldType` enum and is not configurable; the old `fields.*.type`
entries and `fields.text` (never read: `Input` reads `fields.input`) were removed (CORE-007).

| Key | Default | Read by | Real effect | Doc |
|-----|---------|---------|-------------|-----|
| `fields.input.component` | `'FieldText'` | `Http/Fields/Field.php` | component of `Input` and of any field without its own key | yes |
| `fields.<name>.component` (43 more: every scalar field, `count`/`exists`, every relation field) | `Field<Name>` | the matching class in `src/Http/Fields/` or `src/Http/Fields/Relations/` | component name sent in the field payload | yes |
| `fields.file.max_size` | `10 * 1024 * 1024` | `Http/Fields/File.php` | default max upload size (bytes) | yes |
| `fields.image.max_size` | `5 * 1024 * 1024` | `Http/Fields/Image.php` | default max upload size (bytes) | yes |
| `fields.multi_image.max_size` | `5 * 1024 * 1024` | `Http/Fields/MultiImage.php` | default max upload size per image (bytes) | yes |

Every declared component equals the fallback in its class, so publishing the file changes nothing until
it is edited (`ConfigurationKeysTest` › "ships config component defaults identical…").

### API and frontend prefixes

| Key | Default | Read by | Real effect | Doc |
|-----|---------|---------|-------------|-----|
| `api.prefix` | `'nadota-api'` | `Resource.php:481`; `Http/Controllers/ResourceController.php:89`; `Http/Fields/Traits/ResourceFrontUtils.php:9` (no default); `Http/Fields/Traits/RelationshipTrait.php:155`; `Http/Filters/DynamicSelectFilter.php:269, 279, 288`; `Http/Filters/RelationFilter.php:87`; relation fields `BelongsToMany.php:668`, `HasMany.php:510, 640`, `HasManyThrough.php:374`, `HasOne.php:290`, `MorphedByMany.php:401`, `MorphMany.php:471`, `MorphOne.php:297`, `MorphTo.php:447, 465, 634`, `MorphToMany.php:515` | the prefix the routes are mounted on (`Providers/RouteServiceProvider.php`) **and** of every URL handed to the frontend (menu `apiUrl`, relation/option/action-event URLs, export URL in `Http/Traits/ResourceExportable.php`). The undeclared `nadota.prefix` and `nadota.api_prefix` are no longer read (CORE-001) | yes |
| `frontend.prefix` | `'resources'` | `ResourceFrontUtils.php:14` (no default); `BelongsToMany.php:695`, `HasMany.php:511`, `HasOne.php:291`, `MorphMany.php:472`, `MorphOne.php:298` | prefix of `frontendUrl` in the menu and of the SPA links of relation items | yes |

### Action events

| Key | Default | Read by | Real effect | Doc |
|-----|---------|---------|-------------|-----|
| `action_events.enabled` | `env('NADOTA_TRACK_ACTIONS', true)` | `Providers/ResourceServiceProvider.php:42` (migrations), `:92` (registers `ActionEventResource`); `Http/Traits/TracksActionEvents.php:121` (CRUD services) | switches migrations, the built-in resource and CRUD logging. **Not** action runs (AUD-024, open at the time of writing) | partial ("master switch") |
| `action_events.system_user_id` | `env('NADOTA_SYSTEM_USER_ID', null)` | `Http/Services/ActionEventService.php:57` | `user_id` when nobody is authenticated. From `.env` it is a string, coerced to `int` by the `?int` return type (a non-numeric value throws) | yes |
| `action_events.exclude_fields` | 7 sensitive keys | `ActionEventService.php:319` (cached per service instance) | keys stripped from `fields`/`original`/`changes` | yes |
| `action_events.track_fields` / `track_original` / `track_changes` | `true` | `ActionEventService.php:310` (as `"…track_{$column}"`) | a disabled column is stored empty | yes |
| `action_events.dispatch_events` | `env('NADOTA_DISPATCH_ACTION_EVENTS', true)` | `ActionEventService.php:292`; `Jobs/LogActionEvent.php:45` | fire `ActionLogged` | yes |
| `action_events.queue` | `env('NADOTA_ACTION_EVENTS_QUEUE', false)` | `ActionEventService.php:302` | write rows from the `LogActionEvent` job | yes |
| `action_events.queue_name` | `env('NADOTA_ACTION_EVENTS_QUEUE_NAME', 'default')` | `ActionEventService.php:277` | queue of that job | yes |

### Export

| Key | Default | Read by | Real effect | Doc |
|-----|---------|---------|-------------|-----|
| `export.enabled` | `env('NADOTA_EXPORT_ENABLED', true)` | — | none (AUD-014) | contradicts ("global export switch") |
| `export.formats` | `['excel', 'csv']` | `Http/Traits/ResourceExportable.php:48` | allowed formats when the resource does not set `$allowedExportFormats` | yes |
| `export.default_format` | `'excel'` | `Http/Services/ResourceExportService.php:40`; `Http/DataTransferObjects/ExportRequestDTO.php:23` | format when the request names none (not intersected with the resource formats) | yes |
| `export.sync_limit` | `env('NADOTA_EXPORT_SYNC_LIMIT', 1000)` | — | none; `syncLimit` comes from `$syncExportLimit` (AUD-014) | contradicts ("surfaced in the export config payload") |
| `export.chunk_size` | `env('NADOTA_EXPORT_CHUNK_SIZE', 500)` | — | none; hard-coded 500 (AUD-014) | contradicts ("chunk size used when iterating") |

## Service providers

```mermaid
flowchart LR
    A[Package discovery<br/>composer.json extra.laravel.providers] --> B[NadotaServiceProvider]
    B -- register --> B1[mergeConfigFrom config/nadota.php]
    B -- register --> C[ServiceBindingServiceProvider::register<br/>contract → service singletons]
    B -- boot --> B2[console: publishes nadota-config, nadota-provider]
    B -- boot, 1st --> D[RouteServiceProvider::boot<br/>reads nadota.api.prefix, nadota.middlewares]
    B -- boot, 2nd --> E[ResourceServiceProvider::boot]
    E --> E3[loadMigrationsFrom database/migrations<br/>if action_events.enabled]
    E --> E4[registerResources]
    E4 --> F2["ResourceManager::registerResource(path_resources)<br/>missing dir → nothing; merged into the registry"]
    E4 --> F3[registerResourceClass(ActionEventResource) if enabled]
    E4 --> F4[removeResourcesByClass(NadotaService::getExcludedResources())]
```

### `ServiceBindingServiceProvider`

Singletons: `ResourceAuthorizationInterface → ResourceAuthorizationService`, `MenuServiceInterface →
MenuService`, and the Index/Create/Store/Show/Edit/Update/Destroy/ForceDelete/Restore/Export contracts →
their services; plus `ActionEventService` (shared batch id per process) and `RelationIndexService`.
`ActionExecutionService` is not bound (auto-resolved). Note: the authorization singleton is stateful
(`setModel()` then `authorizedTo()`), and every `Resource` keeps the instance it received in its
constructor — safe in a synchronous request, fragile if two checks ever interleave.

### `RouteServiceProvider`

- Public group: `routes/public.php` (`GET /options`), prefix `nadota.api.prefix` (default `nadota-api`),
  middleware `['api']`, names `nadota.api.*`.
- Protected group: `routes/api.php`, same prefix and names, middleware `nadota.middlewares`.
- Both exclude `SubstituteBindings`.

### Publishing (`NadotaServiceProvider`, console only)

Tag `nadota-config` → `config_path('nadota.php')`; tag `nadota-provider` → `app_path('Providers/NadotaServiceProvider.php')`
from `stubs/NadotaServiceProvider.stub` (a starter provider with commented `excludeResources()`,
`configureMenuSections()` and `addMenuItems()` calls). Both are registered by `NadotaServiceProvider`, so
`vendor:publish --provider="SchoolAid\Nadota\NadotaServiceProvider" --tag=…` and `--tag=…` alone both
work (AUD-034).

### `ResourceServiceProvider`

- **Migrations**: `database/migrations` (create `action_events`, fix `exception` column, make `user_id`
  nullable) loaded only while `action_events.enabled` is true. Disabling tracking after migrating leaves
  the table in place.
- **Resource discovery** (`src/ResourceManager.php`, `registerResource()`), once per boot, in every
  environment (no cache):
  1. `$path` is used as is when absolute, otherwise under `base_path()`; a directory that does not exist
     registers nothing (AUD-031).
  2. `Finder` lists `*Resource.php` recursively; the class is read from each file's `namespace` and
     `class` declaration with `token_get_all()` (AUD-032).
  3. Kept when it extends `Resource` and is instantiable (abstract classes are skipped); key
     `Helpers::toUri()` (singular, `-resources` stripped); duplicate key within the scan, or a key already
     registered by another class → `Exception`; missing `$model` → `Exception`.
  4. The scan is **merged** into the registry (classes registered earlier with `registerResourceClass()`
     stay, AUD-032), then the built-in resource is added and exclusions applied.
- **Exclusions**: `NadotaService::excludeResources()` works from an application provider's `register()`
  (applied here) or `boot()` (removes the classes from the registry right away) (AUD-036).

## Test coverage

| Behaviour | Test |
|-----------|------|
| Declared vs read keys (drift guards), component defaults = fallbacks, boolean labels declared, no unread `path`/`namespace`/`key_resources_cache`, every `fields.*` read and declared, one API prefix key | `tests/Unit/Config/ConfigurationKeysTest.php` |
| Gap: export keys (AUD-014) | same file, skipped |
| Shallow merge, route prefix, default middleware, migrations + built-in resource per `action_events.enabled`, exclusions before/after boot, publishing through `--provider` and the shipped stub, production boot, missing and absolute `path_resources` | `tests/Unit/Config/NadotaServiceProviderTest.php` |
| Discovery: namespace mirrors path, subdirectories, non-matching files/classes, any PSR-4 mapping, abstract classes skipped, duplicate key (in the scan and against the registry), rescan, missing model, missing/absolute path, merge with `registerResourceClass`, `removeResourcesByClass`, 404 key | `tests/Unit/Config/ResourceManagerDiscoveryTest.php` |

The discovery tests build a temporary `app/Nadota` tree in the system temp dir and point `base_path()`
at it; `NadotaServiceProviderTest` boots the real provider after replacing the `nadota` config.

## Corrected reference for `configuration.md`

Applied to [`docs/getting-started/configuration.md`](../getting-started/configuration.md) on 2026-11-28
(AUD-037): removed keys gone, `path_resources` semantics, `middlewares` warning, `filters.boolean.*`, the
three `max_size` keys, `fields` = components only, `api.prefix` = routes and URLs, the stray table-name
sentence moved. Left to the owners of the open issues, so the docs follow whatever fix lands: the export
keys (AUD-014) and the `action_events.enabled` caveat for action runs (AUD-024).

## Issues

| ID | Summary | Severity |
|----|---------|----------|
| [AUD-030](../testing/findings/audit.md#aud-030--routes-read-nadotamiddlewares-before-the-package-config-is-merged) | Routes read middlewares before the merge | medium |
| [AUD-031](../testing/findings/audit.md#aud-031--boot-crashes-when-path_resources-is-missing-or-absolute) | Boot crashes on missing/absolute `path_resources` | high |
| [AUD-032](../testing/findings/audit.md#aud-032--discovery-derives-class-names-from-paths-and-wipes-earlier-registrations) | Path-derived class names; registry replaced | medium |
| [AUD-033](../testing/findings/audit.md#aud-033--key_resources_cache-is-checked-but-never-written) | Resource cache never written | low |
| [AUD-034](../testing/findings/audit.md#aud-034--documented-publish-commands-publish-nothing-provider-stub-missing) | Publish commands broken, stub missing | medium |
| [AUD-035](../testing/findings/audit.md#aud-035--path-and-namespace-config-keys-are-never-read) | `path`, `namespace` unused | low |
| [AUD-036](../testing/findings/audit.md#aud-036--excluderesources-only-works-if-called-before-the-package-boots) | Exclusion timing | low |
| [AUD-037](../testing/findings/audit.md#aud-037--configurationmd-is-incomplete-and-partly-wrong) | `configuration.md` incomplete / wrong | low |
| Also | AUD-012 (insecure default middleware), AUD-014 (export keys), AUD-024 (`enabled` vs actions), AUD-028 (built-in resource), CORE-001, CORE-007 | |

Status as of 2026-11-28: AUD-030 fixed (`0bb193d`), AUD-012 fixed (`c12db48`), AUD-031…037, CORE-001 and
CORE-007 fixed on `audit/menu`; AUD-014 and AUD-024 belong to the exports/actions work.
