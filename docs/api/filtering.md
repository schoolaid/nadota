# Filtering & Search

The wire format for filters and search: what the backend sends to describe available filters, and what the frontend sends to apply them. Validated against the index pipeline (`ApplyFiltersPipe`, `ApplySearchPipe`) and `GlobalOptionsController`.

For filter concepts (defining filters, custom filters, morph filters) see [filters/README.md](../filters/README.md). For routes see [routes.md](./routes.md); for the full filter object shape inside `data` see [responses.md](./responses.md).

## Backend → Frontend: filter definitions

Available filters come from:

- `GET /{resourceKey}/resource/filters` (or inside `GET /{resourceKey}/resource/config` under `filters`).
- For paginated relations, in the listing response under `meta.filters`.
- For all resources at once: `GET /options` (public) returns each resource with `key` + `filters` (filter `key`/`label` only).

Each filter object (produced by the filter's `toArray()`) typically looks like:

```json
{
  "key": "title",
  "label": "Title",
  "component": "FilterText",
  "type": "text",
  "options": [],
  "value": "",
  "props": {},
  "isRange": false,
  "filterKeys": { "value": "title" }
}
```

Key fields:

| Field | Description |
|-------|-------------|
| `key` | Unique filter key within the resource. A single-value filter is applied as `filters[key]`. |
| `label` | Display label (may be a translation key). |
| `component` | Frontend component to render. |
| `type` | Filter type: the field type for field filters (`text`, `email`, `number`, `currency`, `percentage`, `date`, `datetime`, `time`, `boolean`, `checkbox`, `select`, `radio`, `status`, `belongsTo`, `hasMany`, …) or the filter's own (`select`, `number`, `date`, `boolean`, `exists`, `relation`, `dynamicSelect`). A range keeps its type; only `component` and `isRange` change. |
| `options` | Options for select-style filters. |
| `value` | Default value. |
| `props` | Extra rendering/behavior props (endpoints, dependencies, ...). |
| `isRange` | Whether it is a range filter (`from`/`to`). |
| `filterKeys` | The request keys: `{value}` for a single-value filter, `{from, to}` for a range. Build requests from these, not from `key`. |

Keys are unique per resource. The filters of the filterable fields come first and keep their key; a
filter declared in `filters()` whose key is already taken (for example a `NumberFilter('Age Range', 'age')`
next to `Number::make('Age', 'age')->filterable()`) is renamed `{key}_2`, `{key}_3`… A renamed range
filter keeps its `_from`/`_to` request keys when nobody else uses them. Choose a key yourself with
`->withKey('age_range')`.

Every listed filter is applied: the index, the relation listings and `/filters` use the same set
(every filterable field the request may see on the index or on the detail view, plus `filters()`; a field `showWhen()` / `hideWhen()` hides from the user gives no filter).

### Select filter

```json
{
  "key": "category_id",
  "label": "Category",
  "component": "FilterSelect",
  "type": "select",
  "options": [ { "label": "News", "value": 1 }, { "label": "Blog", "value": 2 } ],
  "isRange": false,
  "filterKeys": { "value": "category_id" }
}
```

### Boolean filter

```json
{
  "key": "is_published",
  "label": "Published",
  "component": "FilterBoolean",
  "type": "boolean",
  "options": [ { "label": "Sí", "value": true }, { "label": "No", "value": false } ],
  "props": { "trueValue": 1, "falseValue": 0 },
  "filterKeys": { "value": "is_published" }
}
```

The option values are real booleans (sent as `1`/`0` or `true`/`false`). The labels default to
`Sí`/`No` and come from `nadota.filters.boolean.true_label` / `false_label`. Exists filters
(`type: "exists"`) render with the same component and ship the same options.

### Range filter

```json
{
  "key": "created_at",
  "label": "Created At",
  "component": "FilterDateRange",
  "type": "datetime",
  "isRange": true,
  "filterKeys": { "from": "created_at_from", "to": "created_at_to" }
}
```

### Dynamic / morph filters

Dynamic-select filters carry an `endpoint` (and `endpointTemplate`) in `props`, with `dependsOn` / `filtersToSend` for dependencies:

```json
{
  "key": "commentable_id",
  "label": "Commentable",
  "component": "FilterDynamicSelect",
  "type": "dynamicSelect",
  "props": {
    "endpointTemplate": "/nadota-api/comments/resource/field/commentable/morph-options/{morphType}",
    "isMorphEndpoint": true,
    "dependsOn": ["commentable_type"],
    "filtersToSend": ["commentable_type"],
    "applyToQuery": true
  }
}
```

- `isMorphEndpoint: true` → replace `{morphType}` in the endpoint with the selected morph type value before fetching options.
- `dependsOn` → reset/refetch when those filters change.
- `filtersToSend` → include those filter values when fetching options.
- `applyToQuery: false` → the filter is auxiliary (used only to drive other filters' options) and is ignored when building the final query.

See [morph filters](../filters/README.md) for the type/entity pairing.

## Frontend → Backend: applying filters

Filters are sent as a `filters` object in the query string, keyed by each filter's `key`:

```http
GET /nadota-api/posts/resource?filters[title]=Laravel&filters[category_id]=1&filters[is_published]=true
```

Range filters use the flat request keys of `filterKeys` (`{key}_from` / `{key}_to`):

```http
GET /nadota-api/posts/resource?filters[created_at_from]=2026-01-01&filters[created_at_to]=2026-12-31
```

The nested form under the filter `key` is accepted too:

```http
GET /nadota-api/posts/resource?filters[created_at][from]=2026-01-01&filters[created_at][to]=2026-12-31
```

> `FilterCriteria::normalize()` turns either form into the `{ "start": ..., "end": ... }` value range filters receive, on the index and on relation listings alike. Either bound may be omitted. A date range whose `to` is a bare date (`2026-12-31`) includes that whole day.

Values:

- `null`, `""` and `[]` mean "no filter"; `0` and `"0"` are values.
- Several values (`filters[age][]=8&filters[age][]=12`) match any of them on select, number, belongs-to and relation filters.
- `filters` must be an array: `?filters=abc` answers **422**. A text filter answers **422** for an array value.
- Text filters match `LIKE %value%` with `%` and `_` taken literally.
- A boolean or exists filter ignores values that are not a boolean spelling (`true`/`false`, `1`/`0`).

Morph filters send the type and entity together:

```http
GET /nadota-api/comments/resource?filters[commentable_type]=post&filters[commentable_id]=1
```

On the backend, `request->get('filters')` is an associative array keyed by request key. Each filter converts its value to the appropriate type when applying it to the query.

### Combining filters

```http
GET /nadota-api/posts/resource?filters[title]=Laravel&filters[category_id]=1&filters[created_at_from]=2026-01-01&filters[created_at_to]=2026-12-31
```

## Search

Search is separate from filters. The query parameter name is the resource's **search key** — read it from `info.search.key` (default `globalSearch`) and whether search is `enabled`:

```http
GET /nadota-api/users/resource?globalSearch=jane
```

Behavior (from `ApplySearchPipe`):

- The term is matched with `LIKE %term%` against the resource's searchable attributes; `%` and `_` in the term match literally. `"0"` is a term; an empty term means no search; an array answers **422**.
- Searchable relations are matched via `orWhereHas`, supporting dotted paths (`user.name`, `category.parent.title`).
- If the resource defines `applySearch()`, that custom logic is added too.
- If nothing is searchable and there is no custom search, the term is ignored (`search.enabled` is `false`). A field's `->searchable()` flag does not make the resource searchable.

For paginated relation listings, search uses the `search` query parameter and matches the related resource's searchable attributes:

```http
GET /nadota-api/schools/resource/1/relation/students?search=jane&page=1&per_page=25
```

## Worked example (morph filter flow)

1. Load filter definitions:

   ```http
   GET /nadota-api/comments/resource/config
   ```

   The `commentable_id` filter is a `FilterDynamicSelect` with `isMorphEndpoint` and `dependsOn: ["commentable_type"]`.

2. User selects a type (`commentable_type = "post"`). Frontend builds the endpoint by replacing `{morphType}`:

   ```http
   GET /nadota-api/comments/resource/field/commentable/morph-options/post
   ```

   Response:

   ```json
   { "success": true, "options": [ { "value": 1, "label": "Post 1" } ] }
   ```

3. User selects an entity and applies:

   ```http
   GET /nadota-api/comments/resource?filters[commentable_type]=post&filters[commentable_id]=1
   ```

   The response is the standard [index envelope](./responses.md#index-list-envelope).

## Mapping summary

| Filter `key` in definition | Request | Result |
|----------------------------|---------|--------|
| `title` | `filters[title]=value` | `WHERE title LIKE '%value%'` |
| `category_id` | `filters[category_id]=1` | `WHERE category_id = 1` |
| `is_published` | `filters[is_published]=true` | `WHERE is_published = 1` |
| `created_at` (range) | `filters[created_at_from]=...&filters[created_at_to]=...` (or `filters[created_at][from]`…) | `WHERE created_at >= ... AND created_at < {to + 1 day}` |
| `commentable_type` | `filters[commentable_type]=post` | morph type resolved to the stored type (`getMorphClass()`: the morph-map alias, or the class name) |
| `commentable_id` | `filters[commentable_id]=1` | `WHERE commentable_id = 1` |

The exact SQL depends on each filter's implementation — see [filters/README.md](../filters/README.md).
