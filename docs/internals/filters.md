# Filter System (Internals)

The mechanics of how filters are declared, auto-generated from fields, serialized to the frontend, and applied to the Eloquent query. Version 1.1.4, namespace `SchoolAid\Nadota`. For usage and the filter catalog, see [filters guide](../filters/README.md).

## Overview

A filter is an object that knows how to (a) serialize itself into a descriptor the frontend renders, and (b) mutate an Eloquent query given a value. Filters reach the query from two sources: explicit resource filters (`Resource::filters()`) and filters auto-generated from `->filterable()` fields. Both streams are merged, matched to request values by key, and applied.

```
Definition
   ├─ Resource::filters()                explicit Filter instances
   └─ Field->filterable()                FilterableTrait::filters() → auto Filter(s)

Serialization (metadata endpoint)
   └─ Filter::toArray($request)          → { key, label, component, type, options, value, props, isRange, filterKeys }

Collection (one set for listing and applying)
   └─ FilterCriteria::filtersFor(resource, request)
        every filterable field (flattenFields) → filters(), then Resource::filters()
        FilterCriteria::uniqueKeys()          → unique keys and request keys

Application (index pipeline, relation listings)
   └─ ApplyFiltersPipe / RelationIndexService::applyFilters()
        FilterCriteria::requestValues()       → filters[...] (422 if not an array)
        FilterCriteria::normalize()           → one value per filter key
        FilterCriteria(values)->apply(request, query, filters)
             └─ Filter::apply(request, query, value)  → mutated query
```

## Base class: Filter

`src/Http/Filters/Filter.php` is the abstract base implementing `FilterInterface` and using `Makeable`. Core properties: `name`, `type` (`'text'` default), `component` (`'select-filter'` default), `field`, `id`, `key`.

Constructor signature: `__construct(?string $name, ?string $field, ?string $type, ?string $component, $id)`. When no component is passed it derives `'Filter' . ucfirst($type)`; subclasses override this in their own constructors (e.g. `FilterSelect`, `FilterBoolean`). The `id` defaults to `Helpers::slug($name)`. `$this->key` is cached from `key()`.

Key methods:

- `abstract apply(NadotaRequest $request, $query, $value)` — every concrete filter implements this.
- `key()` — returns the `withKey()` key, else `$this->field` (the attribute), else the name lower-cased without spaces. The key is the identity used to match request values; `FilterCriteria::uniqueKeys()` renames a later duplicate `{key}_2`, `{key}_3`…
- `withKey(string)` — choose the key; `withRangeKeys(string $prefix)` pins a range filter's `{prefix}_from` / `{prefix}_to`.
- `resources(NadotaRequest $request): array` — option source (empty by default).
- `default()`, `props()`, `isRange()` (false), `getFilterKeys()` (`['value' => key()]`; ranges `{field}_from` / `{field}_to`, or from the `withKey()` key).
- `isBlank()`, `rangeBounds()`, `listValues()` — the shared value rules: `null`, `''`, `[]` mean "no filter", `0` is a value.
- `toArray($request)` — the serialized descriptor:

```php
return [
    'key'        => $this->key(),
    'label'      => $this->name(),
    'component'  => $this->component(),
    'type'       => $this->type,
    'options'    => /* normalized from resources($request) */,
    'value'      => $this->default(),
    'props'      => $this->props(),
    'isRange'    => $this->isRange(),
    'filterKeys' => $this->getFilterKeys(),
];
```

`toArray()` normalizes options into `{ value, label }`: already-shaped entries pass through; arrays gain a `label` from the collection key; scalar `[label => value]` entries become `{ label, value }`.

## FilterCriteria

`src/Http/Criteria/FilterCriteria.php` collects, normalises and applies:

- `filtersFor($resource, $request)` — the filters of every filterable field (`flattenFields()`, so fields hidden from the index count), then `Resource::filters()`, passed through `uniqueKeys()`. `/filters`, `/config`, `ApplyFiltersPipe` and `RelationIndexService` (listing and applying) all call it.
- `uniqueKeys($filters)` — the first filter to claim a key or request key keeps it; a later one is renamed with `withKey("{key}_{n}")`. A range filter renamed only for its key keeps free `_from`/`_to` keys (`withRangeKeys()`).
- `requestValues($request)` — `filters[...]`, `[]` when missing or empty, a `ValidationException` (422) when not an array.
- `normalize($values, $filters)` — one value per filter key: `filters[{key}]` for single-value filters; `filters[{key}_from|_to]` or `filters[{key}][from|to]` collapsed to `['start' => …, 'end' => …]` for ranges.
- `apply()` — constructed with the normalised values, matches each to the filter with that `key()` and calls its `apply()`.

A submitted value with no matching filter is silently ignored; a matching filter with a `null` value is skipped. Filters are AND-combined in iteration order (each `apply()` adds `where`/`whereHas` clauses to the same builder).

## How fields wire filters: FilterableTrait

`src/Http/Fields/Traits/FilterableTrait.php` is mixed into the field base. It turns `->filterable()` into one or more `Filter` instances.

State:

- `filterable` (bool), `filterableType` (defaults to the field's type), `filterAsRange` (bool).
- `filterable()` enables filtering and copies `fieldData->type` as the filter type.
- `filterableRange()` enables filtering and marks the field as a range.
- `getFilterKeys()` returns the request keys of the generated filter (`['value' => key]`, or `['from' => …, 'to' => …]` for ranges; a MorphTo returns `['type' => …, 'value' => …]`). A field that is not filterable returns keys derived from its attribute.

`filters(): array` is the factory the pipeline calls. Dispatch order:

1. Not filterable → `[]`.
2. `whereHas` relation types (`hasMany`, `hasOne`, `belongsToMany`, `morphMany`, `morphOne`) → `createWhereHasFilter()` → one `RelationFilter`.
3. `morphTo` → `createMorphToFilters()` → `MorphToFilter::generateFilters()` (two filters).
4. Otherwise → `createFilterForFieldType()` (single filter, possibly null).

`createFilterForFieldType()` maps `FieldType` to a concrete filter:

| Field type(s) | Filter produced |
|---|---|
| `belongsTo` | `DynamicSelectFilter` (via `createDynamicSelectFilter`) |
| `text`, `textarea`, `email`, `url`, `password` | `DefaultFilter` (LIKE) |
| `number`, `currency` | `NumberFilter` (exact unless range) |
| `date`, `datetime`, `time` | `DateFilter` (single unless range; `time` compares with `whereTime`) |
| `boolean`, `checkbox` | `BooleanFilter` (via `createBooleanFilter`) |
| `select`, `radio`, `status`, `checkboxList` | `SelectFilter` (via `createSelectFilter`; `checkboxList` matches inside the JSON array) |
| `hidden`, `file`, `image`, `json`, `code`, `customComponent`, `keyValue`, `array`, `html` | `null` (not filterable) |
| default | `DefaultFilter` |

When `filterAsRange` is set, `createRangeFilter()` returns a `NumberFilter` (number, currency) or `DateFilter` constructed with `isRange = true`, falling back to `RangeFilter` for other types. `Count` and `Exists` override `filters()` with a `CountFilter` (`has()`) and an `ExistsFilter`.

The trait uses **reflection** to copy field configuration onto the generated filter:

- `createBooleanFilter()` reads `trueValue`/`falseValue` properties off the field if present.
- `createSelectFilter()` calls the field's `getOptions()`, then `formatOptions()` (Radio, CheckboxList), falling back to reflecting an `options` property, which is turned from `[value => label]` into the `{value, label}` list.
- `createDynamicSelectFilter()` reflects the `relation` property and reads `getAttributeForDisplay()` to set `labelField`; enables `searchable`. It intentionally does **not** set `resourceKey` — the options endpoint is resolved at serialization time from the current request's resource.
- `createWhereHasFilter()` builds a `RelationFilter` keyed by the field key (the relation name for MorphOne, which has none), mapping the field type to a relation type, marking multiplicity (`hasMany`/`belongsToMany`/`morphMany` are multiple), and wiring `relation`, `labelField`, and `relatedResource`.
- `createMorphToFilters()` reflects `morphTypeAttribute`, `morphModels`, and `morphResources`, builds a `MorphToFilter`, and returns its `generateFilters()` output.

## Filter application by type

Each concrete filter's `apply()` defines its query semantics:

- **DefaultFilter** (`src/Http/Filters/DefaultFilter.php`) — `field like %value% escape '!'` through `Helpers\Like` (`%` and `_` literal); an array value throws a `ValidationException` (422).
- **SelectFilter** (`src/Http/Filters/SelectFilter.php`) — `whereIn` for array values, else `where(field, value)`; blank values and empty arrays are ignored; `matchJsonArray()` switches to `orWhereJsonContains`. `props()` adds `translateLabels`.
- **BooleanFilter** (`src/Http/Filters/BooleanFilter.php`) — maps truthy strings/ints (`'true'`,`true`,`'1'`,`1`) to `where(field, trueValue)` and falsy ones to `where(field, falseValue)` (`trueValue`/`falseValue` default to `1`/`0`); unrecognized values leave the query untouched. Its option source is `['Sí' => true, 'No' => false]`.
- **NumberFilter** / **DateFilter** — when range and given an array, apply `>=` / `<=` from `start`/`end` (a bare-date `to` becomes `< next day`, so the whole day is included; a `time` DateFilter uses `whereTime`); otherwise exact match (`whereIn` for a list on NumberFilter; `DateFilter` uses `whereDate`, or `whereTime` for `time`). Component switches between `FilterNumber`/`FilterNumberRange` and `FilterDate`/`FilterDateRange`.
- **RangeFilter** (`src/Http/Filters/RangeFilter.php`) — generic range; `apply()` reads `start`/`end` (or `[0]`/`[1]`) and applies `>=`/`<=`. `isRange()` is true; `getFilterKeys()` returns `{from: "{field}_from", to: "{field}_to"}`.
- **DynamicSelectFilter** (`src/Http/Filters/DynamicSelectFilter.php`) — options are loaded from an HTTP endpoint rather than embedded. `apply()` short-circuits when `applyToQuery` is false or the value is blank; if a `relation` is set it uses `whereHas($relation, fn ($q) => $q->where/whereIn(qualified related key, value))`, else it filters the `field` column directly; a list always means `whereIn`. `getEndpointUrl()` builds the options URL: explicit `endpoint`, the morph variant, `/{resourceKey}/resource/options`, the current resource's field options when it has a field with this key, the `/options` of the resource of the model at the end of `relation()`, or none. Carries the dependency/UX props: `valueField`, `labelField`, `multiple`, `searchable`, `applyToQuery`, `dependsOn` (hard — resets dependents), `softDependsOn` (soft — re-filters, keeps valid value), `filtersToSend`, `relation`.
- **RelationFilter** (`src/Http/Filters/RelationFilter.php`) — extends `DynamicSelectFilter` for `hasMany`/`hasOne`/`belongsToMany`/`morphMany`/`morphOne`. `apply()` delegates to `DynamicSelectFilter::apply()` with the relation set (qualified primary key, `applyToQuery(false)` honoured). Adds `relationType` to props.
- **MorphToFilter** (`src/Http/Filters/MorphToFilter.php`) — not applied directly; `generateFilters()` produces a pair (`MorphTypeFilter` selecting the morph type, plus a dynamic-select entity filter). Application sets `where(morphTypeField, morphClass)` and `where`/`whereIn(morphIdField, idValue)`. Alias resolution happens here, so the frontend sends the alias (e.g. `post`) and the query filters on the stored morph class (`getMorphClass()`: `App\Models\Post`, or `post` with a morph map).

## End-to-end flow in the index pipeline

`ApplyFiltersPipe` (`src/Http/Services/Pipes/ApplyFiltersPipe.php`) is where field and resource filters meet:

```php
$filters = FilterCriteria::filtersFor($data->resource, $data->request);

$values = FilterCriteria::normalize(FilterCriteria::requestValues($data->request), $filters);

(new FilterCriteria($values))->apply($data->request, $data->query, $filters);
```

See [pipeline internals](./pipeline.md) for the full pipe ordering.

The same calls serve paginated relations: `RelationIndexService` lists (`meta.filters`) and applies `FilterCriteria::filtersFor()` of the **related** resource against the relation query.

## Request / response shapes

**Request** (query string): filters arrive under `filters[...]`:

```
?filters[title]=Laravel
&filters[category_id]=1
&filters[is_published]=true
&filters[created_at_from]=2025-01-01
&filters[created_at_to]=2025-12-31
```

Range fields use the `{attr}_from` / `{attr}_to` keys defined by `getFilterKeys()` (or the nested `filters[{key}][from|to]`); `FilterCriteria::normalize()` reassembles them.

**Response** (filter descriptors, from `GET /{resource}/resource/filters` or the `config` endpoint) follows the `toArray()` shape: `key`, `label`, `component`, `type`, `options`, `value`, `props`, `isRange`, `filterKeys`. Dynamic-select descriptors additionally carry `endpoint` and morph descriptors carry `props.isMorphEndpoint` / `props.endpointTemplate` (placeholder `{morphType}` is substituted client-side).

## Discrepancies with old docs

The legacy `docs/FILTERS_TECHNICAL.md` (Spanish) is largely accurate in flow but contains stale details corrected here:

- It shows `ApplyFiltersPipe` calling `$resource->getFilters($request)` and `(new FilterCriteria($requestFilters))->apply(...)`. The real pipe merges **field-generated** filters with `Resource::filters()` (`FilterCriteria::filtersFor()`) and normalises the values before constructing `FilterCriteria` — range params are not passed raw.
- It states text fields generate a "TextFilter". There is no `TextFilter` class; text-like fields generate a **`DefaultFilter`** (a LIKE filter).
- Range request examples use nested `filters[created_at][from]`. Both that form and the flat sibling keys `filters[created_at_from]` / `filters[created_at_to]` (from `getFilterKeys()`) are accepted.
- Boolean option labels in the source are `['Sí' => true, 'No' => false]` (the doc shows `Yes`/`No`).

## Related documents

- [Filters guide](../filters/README.md)
- [Index query pipeline](./pipeline.md)
- [Fields guide](../fields/README.md)
- [Architecture](./architecture.md)
