# Fields

Fields describe how a resource's model attributes are displayed, validated, and persisted. Every field extends the abstract `SchoolAid\Nadota\Http\Fields\Field` class and is added to a resource's `fields()` method.

```php
use SchoolAid\Nadota\Http\Fields\Input;
use SchoolAid\Nadota\Http\Fields\Email;
use SchoolAid\Nadota\Http\Fields\Number;

public function fields(NadotaRequest $request): array
{
    return [
        Input::make('Name', 'name')->sortable()->searchable()->required(),
        Email::make('Email', 'email')->required(),
        Number::make('Age', 'age')->min(0)->max(120),
    ];
}
```

## Field Catalog

### Text

| Field | Description | Reference |
| ----- | ----------- | --------- |
| `Input` | Basic single-line text input (`type: text`). | [basic-fields.md](basic-fields.md#input) |
| `Email` | Text input pre-configured with the `email` validation rule. | [basic-fields.md](basic-fields.md#email) |
| `URL` | Text input pre-configured with the `url` validation rule. | [basic-fields.md](basic-fields.md#url) |
| `Password` | Password input that hashes on save and never echoes the value. | [basic-fields.md](basic-fields.md#password) |
| `Textarea` | Multi-line text input with `rows`/`cols`. | [basic-fields.md](basic-fields.md#textarea) |
| `RichText` | WYSIWYG HTML editor with toolbar and sanitization. | [basic-fields.md](basic-fields.md#richtext) |
| `VariableText` | Templated text supporting required/optional variables. | [basic-fields.md](basic-fields.md#variabletext) |

### Numeric

| Field | Description | Reference |
| ----- | ----------- | --------- |
| `Number` | Numeric input with `min`/`max`/`step`. | [basic-fields.md](basic-fields.md#number) |
| `Currency` | Money input with symbol, decimals, and separators. | [basic-fields.md](basic-fields.md#currency) |
| `Percentage` | Percentage stored as the number itself (0–100), with `min`/`max`/`step`/`decimals`. | [basic-fields.md](basic-fields.md#percentage) |
| `Count` | Read-only count of a relation (uses `withCount`). | [basic-fields.md](basic-fields.md#count) |

### Date / Time

| Field | Description | Reference |
| ----- | ----------- | --------- |
| `Date` | Date picker with format and `min`/`max` bounds. | [basic-fields.md](basic-fields.md#date) |
| `DateTime` | Date + time picker with display/store formats. | [basic-fields.md](basic-fields.md#datetime) |
| `Time` | Time picker with step intervals. | [basic-fields.md](basic-fields.md#time) |

### Boolean

| Field | Description | Reference |
| ----- | ----------- | --------- |
| `Checkbox` | Single boolean checkbox with custom true/false values. | [basic-fields.md](basic-fields.md#checkbox) |
| `Toggle` | Boolean toggle switch with labels and custom values. | [basic-fields.md](basic-fields.md#toggle) |
| `Exists` | Read-only boolean showing if a relation exists (`withExists`). | [exists.md](exists.md) |

### Selection

| Field | Description | Reference |
| ----- | ----------- | --------- |
| `Select` | Dropdown select (single/multiple) with options. | [basic-fields.md](basic-fields.md#select) |
| `Radio` | Radio button group. | [basic-fields.md](basic-fields.md#radio) |
| `CheckboxList` | Multi-select checkbox list with min/max. | [basic-fields.md](basic-fields.md#checkboxlist) |
| `Status` | Select-like field that maps values to colored status badges. | [basic-fields.md](basic-fields.md#status) |

### File / Media

| Field | Description | Reference |
| ----- | ----------- | --------- |
| `File` | File upload with disk/path/visibility and URL handling. | [basic-fields.md](basic-fields.md#file) |
| `Image` | File subclass with image preview, thumbnails, dimensions. | [basic-fields.md](basic-fields.md#image) |
| `Signature` | Signature pad stored as base64 or as a file on disk. | [signature.md](signature.md) |

### Code / Data

| Field | Description | Reference |
| ----- | ----------- | --------- |
| `Code` | Source-code editor with language and theme. | [basic-fields.md](basic-fields.md#code) |
| `Json` | JSON editor that decodes/encodes the stored value. | [basic-fields.md](basic-fields.md#json) |
| `KeyValue` | Schema-driven key/value editor. | [basic-fields.md](basic-fields.md#keyvalue) |
| `ArrayField` | List of scalar values (strings, numbers, etc.). | [basic-fields.md](basic-fields.md#arrayfield) |
| `Color` | Color picker (`type: color`). | [basic-fields.md](basic-fields.md#color) |

### Layout / Display

| Field | Description | Reference |
| ----- | ----------- | --------- |
| `Section` | Groups fields under a titled, optionally collapsible section. | [basic-fields.md](basic-fields.md#section) |
| `Html` | Renders raw/sanitized HTML (display only). | [basic-fields.md](basic-fields.md#html) |
| `Hidden` | Hidden input, removed from index/detail. | [basic-fields.md](basic-fields.md#hidden) |

### Special

| Field | Description | Reference |
| ----- | ----------- | --------- |
| `DynamicField` | Renders a different field type based on another attribute. | [dynamic-fields.md](dynamic-fields.md) |
| `CustomComponent` | Mounts a custom frontend component (no DB column). | [custom-fields.md](custom-fields.md) |
| `Lookup` | Form-only value that narrows another field's options (no DB column). | [lookup.md](lookup.md) |

### Relations

| Field | Description | Reference |
| ----- | ----------- | --------- |
| `BelongsTo` | Inverse one-to-one / many-to-one relation. | [relation-fields.md](relation-fields.md) |
| `HasOne` | One-to-one relation. | [relation-fields.md](relation-fields.md) |
| `HasMany` | One-to-many relation. | [relation-fields.md](relation-fields.md) |
| `BelongsToMany` | Many-to-many relation (pivot). | [relation-fields.md](relation-fields.md) |
| `HasOneThrough` / `HasManyThrough` | "Through" relations. | [relation-fields.md](relation-fields.md) |
| `MorphTo` / `MorphOne` / `MorphMany` | Polymorphic relations. | [relation-fields.md](relation-fields.md) |
| `MorphToMany` / `MorphedByMany` | Polymorphic many-to-many relations. | [relation-fields.md](relation-fields.md) |

The full list of registered type strings lives in `SchoolAid\Nadota\Http\Fields\Enums\FieldType`.

---

## Shared Field API

Every field gets the methods below from the base `Field` class and its traits. They return `static`, so they are chainable. Field-specific options are documented in each field's page.

### Construction

```php
public static function make(...$arguments): static
public function __construct(string $label, string $attribute, string $type = 'text', ?string $component = null)
```

`make()` (from the `Makeable` trait) is the canonical entry point. Most fields take `make(string $label, string $attribute)`; relation and special fields differ (e.g. `Count::make($name, $relation)`, `CustomComponent::make($name, $componentPath)`).

```php
Input::make('Full Name', 'name');
```

### Labels, attribute & keys

```php
public function label(string $label): static
public function placeholder(string $placeholder): static
public function component(string $component): static
public function withKey(string $key): static       // override the field key (defaults to the attribute)
public function withAttribute(string $attribute): static
```

Accessors: `getLabel()`, `getName()` (alias of `getLabel()`), `getAttribute()`, `getType()`, `getPlaceholder()`, `getComponent()`, `getKey()` / `key()`.

### State

```php
public function readonly(bool $readonly = true): static
public function disabled(bool $disabled = true): static
public function help(string $text): static
public function alert(string $text, string $type = 'info'): static   // type: info|warning|error|success
```

Readonly and disabled fields are skipped by the default `fill()`, and the store/update services
leave them (with computed fields) out of validation and persistence. The fields of a `Section`
hidden for a form are treated as hidden on that form too.

### Persisting

The store and update services call `fill()` on every writable field. The default `fill()` passes
a value present in the request through `resolveForStore()` (store) or `resolveForUpdate()`
(update), which fields override to convert it (Checkbox/Toggle true and false values, Json/Select
encoding, ArrayField cleaning, DateTime formats). An attribute the request leaves out is not
touched, except on store, where a field with a default stores it. A `PATCH` only validates and
writes the fields whose attributes it sends; a `PUT` validates the whole form.

### Validation

From `ValidationTrait`:

```php
public function rules(array|callable $rules): static
public function required(): static                 // adds the 'required' rule and marks isRequired()
public function nullable(): static
public function creationRules(array $rules): static // applied only on store
public function updateRules(array $rules): static   // applied only on update
public function sometimes(callable $callback): static
public function requiredIf(string $field, mixed $value): static
public function requiredUnless(string $field, mixed $value): static
public function validationMessages(array $messages): static
```

`getRulesFor(bool $isUpdate)` merges base rules with the matching context rules; a context `nullable` cancels a base `required` (and vice versa). Some fields append their own rules (e.g. `Email` adds `email`, `Number` adds `numeric`, `Date` adds `date`, option fields add `in:`).

- `rules()` takes a string, an array, a rule object, a closure rule `fn ($attribute, $value, $fail)`, or a closure without parameters that returns the rules. A string is always a rule, even one that names a PHP function (`'date'`, `'file'`).
- `requiredIf()`/`requiredUnless()` accept a value or a list of values; booleans and `null` are written as `true`/`false`/`null`, which Laravel matches against JSON booleans and form strings (`"1"`/`"0"`).
- `isRequired()` (and `required` in the payload) reads the rules, so `rules(['required'])` counts like `required()`.
- Rules of fields without a column (`HasMany`, `BelongsToMany`, `MorphToMany`, ...) validate the request key of the field (the relation name).
- `MorphTo` rules: unkeyed rules apply to the id column; `['notable_type' => ..., 'notable_id' => ...]` apply to each column; context rules apply too. With declared morph types, the type column must be one of their aliases or resource keys.
- The `rules` sent to the frontend contain strings only: rule objects that can be written as a string (`Rule::in()`, `Rule::unique()`) are sent as that string; closures and other objects are left out.

`validationMessages()` sets custom error messages for store and update. A key that is a rule name applies to the field's attribute; a key containing a dot is used as the full validator key (for nested or `MorphTo` attributes). Each message goes through `__()`, so a translation key or a string listed in the JSON translation files is translated, and the usual placeholders (`:attribute`, `:max`) work:

```php
Input::make('Name', 'name')
    ->required()
    ->validationMessages(['required' => 'Every student needs a name.']);

MultiImage::make('Photos', 'photos')
    ->validationMessages(['photos.*.image' => 'validation.custom.photos.image']);
```

### Default value

From `DefaultValueTrait`:

```php
public function default(mixed $value): static                     // a string is a literal, even 'date' or 'time'
public function defaultUsing(callable $callback): static          // ($request, $model, $resource); any callable, string ones too
public function defaultFromAttribute(string $attribute): static   // supports dot notation
public function defaultWhen(callable $condition, mixed $value): static
```

The default pre-fills the create form (`default` in the payload), is stored when a create leaves
the attribute out (unless the new model already holds a value, e.g. set by `beforeStore()`) or sends `null` (`0`, `"0"`, `""` and `false` are kept), and replaces an explicit
`null` on update. It is not a display fallback: detail, edit and index show what is stored, so a
`null` column is shown as `null`.

### Sorting & searching

```php
public function sortable(): static                 // SortableTrait
public function searchable(): static               // SearchableTrait
public function searchableGlobally(): static       // deprecated: no search reads it; also enables searchable
public function searchWeight(int $weight): static  // deprecated: no search reads it
public function notSearchable(): static            // clears searchable and searchableGlobally
```

`searchable()` is a frontend hint only (`searchable: true` in the field payload). The index and
options searches read the resource's `$searchableAttributes` / `$searchableRelations`
([resources guide](../guides/resources.md#search-configuration)); a field marked `searchable()`
is not searched unless its attribute is listed there.

### Filtering

From `FilterableTrait` (see [../filters/README.md](../filters/README.md)):

```php
public function filterable(): static
public function filterableRange(): static          // exposes {attr}_from / {attr}_to keys
public function getFilterKeys(): array            // the request keys of the generated filter
public function filters(): array                   // the generated Filter objects
```

### Visibility

From `VisibilityTrait`. Each accepts a `bool` or a `callable($request, $resource)`:

```php
public function showOnIndex(callable|bool $value = true): static
public function showOnDetail(callable|bool $value = true): static
public function showOnCreation(callable|bool $value = true): static
public function showOnUpdate(callable|bool $value = true): static
```

Convenience helpers:

```php
public function hideFromIndex(): static
public function hideFromDetail(): static
public function hideFromCreation(): static
public function hideFromUpdate(): static
public function onlyOnIndex(): static
public function onlyOnDetail(): static
public function onlyOnForms(): static     // create + update only
public function exceptOnForms(): static   // index + detail only
public function hideWhen(callable $callback): static
public function showWhen(callable $callback): static
public function onlyWhen(callable $callback): static   // alias of showWhen
```

### Conditional dependencies

The base field exposes the full `dependsOn`/`showWhenEquals`/`computeUsing` API from `DependsOnTrait`. See [depends-on.md](depends-on.md).

### Layout & sizing

```php
public function width(string $width): static   // 'full', '1/2', '1/3', '1/4', '2/3', '3/4', or CSS value
public function fullWidth(): static
public function halfWidth(): static
public function oneThirdWidth(): static
public function twoThirdsWidth(): static
public function oneQuarterWidth(): static
public function threeQuartersWidth(): static
public function tabSize(int $tabSize): static
public function maxHeight(?int $maxHeight): static
public function minHeight(?int $minHeight): static
```

### Computed, virtual & custom fields

```php
public function displayUsing(callable $callback): static  // ($model, $resource); makes non-relation fields computed (readonly, off the forms)
public function computed(bool $computed = true): static    // read-only, hidden from forms
public function virtual(bool $virtual = true): static      // validated but never persisted; implies skipFill
public function skipFill(bool $skip = true): static        // not assigned during store/update (use afterSave)
public function customField(bool $isCustom = true): static
public function componentPath(string $path): static        // path to a custom component; implies customField
public function withData(callable $callback): static       // ($model, $resource) -> props['data']
public function withoutId(): static                        // omit 'id' from relation responses
```

See [custom-fields.md](custom-fields.md) for building your own field types.

### Relation / select-column helpers

```php
public function except(array $columns): static       // exclude columns from the related model
public function exceptFields(array $fieldKeys): static
public function getColumnsForSelect(string $modelClass): array
public function getRelatedColumns(Request $request): ?array
```

### Export

Used by the export feature (see [../guides/exports.md](../guides/exports.md)):

```php
public function exportable(bool $exportable = true): static
public function exportUsing(string $attribute): static   // relation attribute; implies exportable
public function exportSeparator(string $separator): static
public function exportLimit(?int $limit): static
public function resolveForExport(Request $request, Model $model, ?ResourceInterface $resource): mixed
```

### Lifecycle hooks (override points)

Field subclasses may override these (see [../guides/lifecycle-hooks.md](../guides/lifecycle-hooks.md)):

```php
public function resolve(Request $request, Model $model, ?ResourceInterface $resource): mixed
public function resolveForStore(Request $request, Model $model, ?ResourceInterface $resource, $value): mixed
public function resolveForUpdate(Request $request, Model $model, ?ResourceInterface $resource, $value): mixed
public function fill(Request $request, Model $model): void
public function beforeSave(Request $request, Model $model, string $operation): void  // 'store' | 'update'
public function afterSave(Request $request, Model $model): void
public function supportsAfterSave(): bool
```

### Serialization

`toArray(NadotaRequest $request, ?Model $model = null, ?ResourceInterface $resource = null)` produces the field payload sent to the frontend. It includes `label`, `attribute`, `key`, `type`, `component`, `required`, `rules`, `default`, `sortable`, `searchable`, `filterable`, `filterKeys`, the `showOn*` flags, `props`, `optionsUrl`, `dependencies`, and (when a model is supplied) the resolved `value`. See [../api/responses.md](../api/responses.md).
