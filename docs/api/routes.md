# API Routes

Complete endpoint reference for the Nadota REST API, grouped by feature. Validated against `routes/api.php`, `routes/public.php` and the controllers.

Base prefix: `/nadota-api` (configurable — see [README](./README.md#base-url--prefix)). All examples below omit the prefix; prepend it to every path. Resource routes use the pattern `/{resourceKey}/resource/...` where `{resourceKey}` is the resource key (e.g. `users`, `posts`).

For response shapes see [responses.md](./responses.md). For filter/search query format see [filtering.md](./filtering.md).

## Navigation / Menu

| Method | Path | Route name | Purpose |
|--------|------|-----------|---------|
| GET | `/menu` | `menu` | Build the navigation tree (sections and resource items the user can view). |

See the [menu guide](../guides/menu.md). Menu items are filtered by the `viewAny` policy, the resource's `displayInMenu()` and its `canSee()`.

## Resource config

| Method | Path | Route name | Purpose |
|--------|------|-----------|---------|
| GET | `/{resourceKey}/resource/config` | `resource.config` | Everything to render the resource in one call: `resource`, `fields`, `filters`, `actions`, `sections`, `export`. |
| GET | `/{resourceKey}/resource/info` | `resource.info` | Resource info object (`toInfoArray`) plus `export` config. |
| GET | `/{resourceKey}/resource/fields` | `resource.fields` | Fields shown on index. |
| GET | `/{resourceKey}/resource/filters` | `resource.filters` | Available filters (field-based + resource-level). See [filtering.md](./filtering.md). |
| GET | `/{resourceKey}/resource/data` | `resource.compact` | Compact, unpaginated records. Query: `fields` (comma-separated column list). Returns a plain array. |

The `config` endpoint's `sections` key contains `detail`, `create` and `update` layouts. Each section has `type` (`default`/`section`), optional `title`/`icon`/`description`/`collapsible`/`collapsed`, and `fieldKeys`.

## CRUD

| Method | Path | Route name | Purpose |
|--------|------|-----------|---------|
| GET | `/{resourceKey}/resource` | `resource.index` | List records (paginated, searchable, filterable, sortable). |
| GET | `/{resourceKey}/resource/create` | `resource.create` | Fields with defaults for the create form. |
| POST | `/{resourceKey}/resource` | `resource.store` | Create a record (201 on success). |
| GET | `/{resourceKey}/resource/{id}` | `resource.show` | Show a single record (a trashed one too, when the resource uses soft deletes). |
| GET | `/{resourceKey}/resource/{id}/edit` | `resource.edit` | Fields with current values for the edit form (`404` for a trashed record). |
| PUT | `/{resourceKey}/resource/{id}` | `resource.update` | Update a record. |
| PATCH | `/{resourceKey}/resource/{id}` | `resource.patch` | Partial update: same handler as PUT, but only the fields whose attributes the request sends are validated and written. |
| DELETE | `/{resourceKey}/resource/{id}` | `resource.destroy` | Delete a record (soft delete if the model supports it). |

### Index query parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `page` | int | 1 | Page number (standard Laravel pagination). |
| `perPage` | int | resource default | Items per page. Must be one of the resource's `allowedPerPage`; any other value (or a non-positive / non-numeric one) falls back to the resource `perPage`. |
| `sortField` | string | — | Field key to sort by (must be a sortable field). |
| `sortDirection` | string | `desc` | `asc` or `desc` (any case); any other value is read as `desc`. |
| `<searchKey>` | string | — | Global search term. The query key is the resource's search key (default `globalSearch`); read it from `info.search.key`. |
| `filters` | object | — | Filter values sent as `filters[key]=value`. See [filtering.md](./filtering.md). |
| `mobile` | bool | auto | Force the mobile-shaped meta (also auto-detected via User-Agent). |
| `include_links` | bool | false | Include pagination `links` even on mobile. |

> Sorting falls back to the resource default sort, then to `created_at desc` if the model uses timestamps.

> Soft-delete scope (`withTrashed`) is applied by the resource's query when soft deletes are enabled; see [Soft deletes](#soft-deletes) and the [soft deletes guide](../guides/soft-deletes.md).

### Store / Update request body

Send field attributes as a flat JSON object keyed by attribute name:

```json
{
  "name": "John Doe",
  "email": "john@example.com"
}
```

Validation rules come from the resource's fields. On failure the response is `422` with `message` + `errors`.

Record routes (show, edit, update, delete, force, restore, permissions) load the record through the resource's `getQuery()`; `queryIndex()` only scopes the listing (and `/data`).

## Soft deletes

Available only when the resource's model uses soft deletes (`allowedSoftDeletes` is `true` in info).

| Method | Path | Route name | Purpose |
|--------|------|-----------|---------|
| DELETE | `/{resourceKey}/resource/{id}/force` | `resource.forceDelete` | Permanently delete a (possibly trashed) record. |
| POST | `/{resourceKey}/resource/{id}/restore` | `resource.restore` | Restore a trashed record. |

If the resource does not support soft deletes, these return `400` with a message. See the [soft deletes guide](../guides/soft-deletes.md).

## Permissions

| Method | Path | Route name | Purpose |
|--------|------|-----------|---------|
| GET | `/{resourceKey}/resource/{id}/permissions` | `resource.permissions` | Per-record permission flags plus action URLs (trashed records included when the resource uses soft deletes). |

Returns `data.id`, `data.permissions` (e.g. `view`, `update`, `delete`, `forceDelete`, `restore`) and `data.urls` (`show`, `edit`, `update`, `delete`, `forceDelete`, `restore`, `actionEvents`) where allowed entries are URLs and disallowed ones are `null`.

## Relations

| Method | Path | Route name | Purpose |
|--------|------|-----------|---------|
| GET | `/{resourceKey}/resource/{id}/relation/{field}` | `resource.relation.index` | Paginated items of a multi-record relation field. |

Supported relation field types: `HasMany`, `BelongsToMany`, `MorphMany`, `MorphToMany`, `MorphedByMany`, `HasManyThrough`. The `{field}` segment may be the field key or the relation name. Used when a relation field is configured with `->paginated()` (such fields are not loaded on the parent's show response).

### Query parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `page` | int | 1 | Page number. |
| `per_page` | int | 15 (max 100) | Items per page; a non-positive or non-numeric value is the default. |
| `search` | string | — | Searches the related resource's searchable attributes. |
| `sort_field` | string | field `orderBy()` | Key of a sortable field of the related resource (or of the relation's own `fields()`); anything else is ignored and the field's `orderBy()` applies. |
| `sort_direction` | string | `orderBy()` direction, else `desc` | `asc` or `desc`; any other value is the default. |
| `filters` | object | — | Filters from the related resource's filterable fields. |

The response `meta` includes `relation_type`, `has_pivot`, available `filters` and `actions`. See [relation fields](../fields/relation-fields.md).

## Actions

| Method | Path | Route name | Purpose |
|--------|------|-----------|---------|
| GET | `/{resourceKey}/resource/actions` | `resource.actions` | List actions. Query `context` = `index` (default) or `detail`; optional `resources[]` = the records the actions will run on. |
| GET | `/{resourceKey}/resource/actions/{actionKey}/fields` | `resource.actions.fields` | Fields of a specific action, optionally for `resources[]`. `404` if the action is not found. |
| POST | `/{resourceKey}/resource/actions/{actionKey}` | `resource.actions.execute` | Execute an action. |

### Execute request body

```json
{
  "resources": [1, 2, 3],
  "subject": "Hello",
  "message": "Body text"
}
```

`resources` is the list of selected record IDs plus any action field values. If `resources` is empty and the action is not standalone, the response is `422` (`No resources selected.`); a `resources` value that is not a list of ids, or field values that fail the action fields' rules, answer `422` with `errors`. With `resources[]` the two GET routes load those records (through `getQuery()`, requiring `view`; `404` for an id that does not resolve) and hand them to the action's `fields()`: see [Fields that depend on the record](../guides/actions.md#fields-that-depend-on-the-record). The execute response shape (message/danger/redirect/download/openInNewTab) is documented in [responses.md](./responses.md#action-execution) and the [actions guide](../guides/actions.md).

## Action events

Per-record audit history (when action tracking is enabled). `{eventId}` is numeric; `{id}` is any record key.

Both routes require `view` on the record, resolved through the resource's `getQuery()`: `403` when the user cannot view it, `404` when it does not exist or the resource query does not expose it.

| Method | Path | Route name | Purpose |
|--------|------|-----------|---------|
| GET | `/{resourceKey}/resource/{id}/action-events` | `resource.action-events` | Paginated audit events for a record. |
| GET | `/{resourceKey}/resource/{id}/action-events/{eventId}` | `resource.action-events.show` | A single audit event. |

### List query parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `page` | int | 1 | Page number. |
| `per_page` | int | 15 (max 100) | Events per page; a non-positive or non-numeric value is the default. |
| `name` | string | — | Filter by action name. |
| `status` | string | — | Filter by status. |
| `user_id` | int | — | Filter by acting user. |

## Attachments

For many-to-many style relations (`HasMany`, `BelongsToMany`, `MorphToMany`, `MorphMany`, `MorphedByMany`). The `{field}` may be the field key or the relation name.

| Method | Path | Route name | Purpose |
|--------|------|-----------|---------|
| GET | `/{resourceKey}/resource/{id}/attachable/{field}` | `resource.attachable` | List items available to attach (paginated). |
| POST | `/{resourceKey}/resource/{id}/attach/{field}` | `resource.attach` | Attach items to the relation. |
| POST | `/{resourceKey}/resource/{id}/detach/{field}` | `resource.detach` | Detach items from the relation. |
| POST | `/{resourceKey}/resource/{id}/sync/{field}` | `resource.sync` | Sync the relation (only relation types that support sync). |

### Support by relation type

| Relation | attachable | attach | detach | sync | pivot |
|----------|:---------:|:------:|:------:|:----:|:-----:|
| HasMany | yes | yes | yes | no | no |
| BelongsToMany | yes | yes | yes | yes | yes |
| MorphToMany | yes | yes | yes | yes | yes |
| MorphedByMany | yes | yes | yes | yes | yes |
| MorphMany | yes | yes | yes | no | no |

### Request bodies

Attach uses `items` (and optional `pivot`):

```json
{
  "items": [1, 2, 3],
  "pivot": { "role": "editor", "expires_at": "2026-12-31" }
}
```

Detach:

```json
{ "items": [1, 2] }
```

Sync (optional per-id pivot, optional `detaching`):

```json
{
  "items": [1, 2, 3],
  "pivot": { "1": { "role": "admin" }, "2": { "role": "user" } },
  "detaching": true
}
```

> The request key is `items`, not `resources`. Authorization uses the `attach`/`detach` policy abilities (sync uses `attach`). Unsupported field types (including fields that are not relations, such as `BelongsTo`, `HasOne` or an `Input`) return `422`; missing fields `404`; unauthorized `403`. `attachable` takes `per_page` (default 25, capped; a non-positive value is the default). See the [attachments guide](../guides/attachments.md).

## Field options

For select / relation fields. The `{fieldName}` is the field name.

| Method | Path | Route name | Purpose |
|--------|------|-----------|---------|
| GET | `/{resourceKey}/resource/field/{fieldName}/options` | `resource.field.options` | Non-paginated options. |
| GET | `/{resourceKey}/resource/field/{fieldName}/options/paginated` | `resource.field.options.paginated` | Paginated options. |
| GET | `/{resourceKey}/resource/field/{fieldName}/morph-options/{morphType}` | `resource.field.morph.options` | Options for a specific morph type of a morph field. |
| GET | `/{resourceKey}/resource/options` | `resource.options` | Records of the resource itself as options (uses `displayLabel`). |
| GET | `/options` | `global.options` (public) | The resources that opt in with `$availableInGlobalOptions = true`, with their filter keys/labels. No resource key. |

### Options query parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `search` | string | `''` | Search term. |
| `limit` | int | 15 (max 100) | Max results (non-paginated); a missing, empty, non-positive or non-numeric value is the default. `meta.limit` reports the applied value. |
| `exclude` | array | `[]` | IDs to exclude. |
| `orderBy` | string | — | Column to order by. |
| `orderDirection` | string | `asc` | `asc` or `desc`; any other value is read as `asc`. |
| `filters` | object | — | Additional filters (used for dependent/morph options). |
| `scope` | object | — | Values for the field's declared `scopedBy()` scopes, keyed by observed field name (`scope[owner]=5`). See [Lookup Fields and Scoped Options](../fields/lookup.md). |
| `page` / `per_page` | int | 1 / 15 (max 100) | For the paginated endpoint (`perPage` is not read). |

Authorization for field/resource options checks `viewAny`, falling back to `viewOptions`. An unknown `{fieldName}` answers `404` with `{"success": false, "message": "Field not found"}`.

`/options` is registered in `routes/public.php` with the `api` middleware only, **not** `nadota.middlewares`: a guest can call it even when every other route requires authentication. It never returns records or filter option values, but it does publish each opted-in resource's key and its filter keys and labels, and it builds those resources' `fields()` / `filters()` without a user. A resource that opts in must therefore tolerate `$request->user() === null` in both methods (use `?->`), or it turns the public endpoint into a 500.

## Export

| Method | Path | Route name | Purpose |
|--------|------|-----------|---------|
| GET | `/{resourceKey}/resource/export` | `resource.export` | Download resource data as a file (binary response). |
| GET | `/{resourceKey}/resource/export/config` | `resource.export.config` | Export configuration for the resource. |

### Export query parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `format` | string | `excel` | Export format; must be allowed (`excel`, `csv` by default). |
| `columns` | array | all | Column keys to export (`columns[]=name`); a scalar is a `422`. |
| `filename` | string | auto | File name without extension. |
| `<searchKey>` | string | — | Apply search (same key as index). |
| `sortField` / `sortDirection` | string | — | Apply sorting. |
| `filters` | object | — | Apply filters. |

Export shares the index query pipeline (search, filters, sorting) without pagination. Returns a file download; disabled exports return `403`, invalid formats `422`.

## Notes on path ordering

Specific routes (attachments, relations, action-events, permissions) are declared before the generic `/{id}` routes; their distinct literal segment is what makes them take precedence. `{id}` is not constrained, so string/UUID keys work everywhere (a non-numeric id on an integer-keyed resource is a `404`); only `{eventId}` is constrained to digits. `{resourceKey}` and `{fieldName}`/`{field}` are string segments.
