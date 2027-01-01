<?php

namespace SchoolAid\Nadota\Http\Fields;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use SchoolAid\Nadota\Contracts\ResourceInterface;
use SchoolAid\Nadota\Http\Fields\Contracts\FieldInterface;
use SchoolAid\Nadota\Http\Fields\DataTransferObjects\FieldDTO;
use SchoolAid\Nadota\Http\Fields\Enums\FieldType;
use SchoolAid\Nadota\Http\Fields\Traits\{
    DefaultValueTrait,
    DependsOnTrait,
    FieldDataAccessorsTrait,
    FieldResolveTrait,
    FilterableTrait,
    RelationshipTrait,
    ScopesOptions,
    SearchableTrait,
    SortableTrait,
    ValidationTrait,
    VisibilityTrait
};
use SchoolAid\Nadota\Http\Requests\NadotaRequest;
use SchoolAid\Nadota\Http\Traits\Makeable;

abstract class Field implements FieldInterface
{
    /**
     * Request attribute with the language of an export. The rows are written while the file is
     * sent, when the application's locale may no longer be that of whoever asked for it.
     */
    public const EXPORT_LOCALE = 'nadota.export.locale';

    use DefaultValueTrait;
    use DependsOnTrait;
    use FieldDataAccessorsTrait;
    use FieldResolveTrait;
    use FilterableTrait;
    use Makeable;
    use RelationshipTrait;
    use ScopesOptions;
    use SearchableTrait;
    use SortableTrait;
    use ValidationTrait;
    use VisibilityTrait;

    protected FieldDTO $fieldData;

    /**
     * Safely get a config value, returning default if container is not available.
     *
     * @param string $key
     * @param mixed $default
     * @return mixed
     */
    protected static function safeConfig(string $key, mixed $default = null): mixed
    {
        try {
            return config($key, $default);
        } catch (\Throwable $e) {
            return $default;
        }
    }

    /**
     * Field width (e.g., 'full', '1/2', '1/3', '1/4', '2/3', '3/4', or custom CSS value)
     */
    protected ?string $width = null;

    /**
     * Tab size for fields that support it
     */
    protected int $tabSize = 4;

    /**
     * Maximum height for the field
     */
    protected ?int $maxHeight = null;

    /**
     * Minimum height for the field
     */
    protected ?int $minHeight = null;

    /**
     * Whether this is a computed field (not stored in database)
     */
    protected bool $computed = false;

    /**
     * Whether this is a virtual field (included in validation but not persisted to DB).
     * Useful for flags/parameters consumed by beforeStore/beforeUpdate hooks.
     */
    protected bool $virtual = false;

    /**
     * Whether to skip filling this field during store/update operations.
     * Useful for custom fields that handle their own data via afterSave.
     */
    protected bool $skipFill = false;

    /**
     * Whether this field is exportable (for relations that are normally excluded).
     */
    protected bool $exportable = false;

    /**
     * Attribute to use when exporting relation items.
     */
    protected ?string $exportAttribute = null;

    /**
     * Separator for joining multiple values in export.
     */
    protected string $exportSeparator = ', ';

    /**
     * Maximum items to include in export (null = no limit).
     */
    protected ?int $exportLimit = null;

    /**
     * Whether this is a custom field (user-defined, not a Nadota built-in)
     */
    protected bool $isCustomField = false;

    /**
     * Whether to include 'id' in the field's response (for relation fields).
     */
    protected bool $includeIdInResponse = true;

    /**
     * Path to the custom component (e.g., '@/components/fields/MyField.vue')
     */
    protected ?string $componentPath = null;

    public function __construct(string $label, string $attribute, string $type = FieldType::TEXT->value, ?string $component = null)
    {
        $this->fieldData = new FieldDTO(
            label: $label,
            attribute: $attribute,
            key: $attribute,
            placeholder: $label,
            type: $type,
            component: $component ?? static::safeConfig('nadota.fields.input.component', 'FieldText')
        );
    }

    public function key(): string
    {
        return $this->fieldData->key;
    }

    public function withKey(string $key): static
    {
        $this->fieldData->key = $key;
        return $this;
    }

    public function withAttribute(string $attribute): static
    {
        $this->fieldData->attribute = $attribute;
        return $this;
    }

    public function toArray(NadotaRequest $request, ?Model $model = null, ?ResourceInterface $resource = null): array
    {
        // Determine operation context from request action parameter
        $action = $request->get('action');
        $isUpdate = $action === 'update' || $action === 'edit';
        $hasContext = in_array($action, ['create', 'store', 'edit', 'update']);

        $data = array_merge($this->fieldData->toArray(), [
            'key' => $this->key(),
            'readonly' => $this->isReadonly(),
            'disabled' => $this->isDisabled(),
            'required' => $hasContext ? $this->isRequired($isUpdate) : $this->isRequired(),
            'helpText' => $this->getHelpText(),
            'alert' => $this->getAlert(),
            'default' => $this->hasDefault() ? $this->resolveDefault($request, $model, $resource) : null,
            'sortable' => $this->isSortable(),
            'searchable' => $this->isSearchable(),
            'filterable' => $this->isFilterable(),
            'filterableRange' => $this->isFilterableRange(),
            'filterKeys' => $this->getFilterKeys(),
            'showOnIndex' => $this->isShowOnIndex($request, $model),
            'showOnDetail' => $this->isShowOnDetail($request, $model),
            'showOnCreation' => $this->isShowOnCreation($request, $model),
            'showOnUpdate' => $this->isShowOnUpdate($request, $model),
            'exportable' => $this->isExportable(),
            'props' => $this->getProps($request, $model, $resource),
            'rules' => $this->rulesForFrontend($hasContext ? $this->getRulesFor($isUpdate) : $this->getRules()),
            'optionsUrl' => $this->getOptionsUrl($resource),
            'dependencies' => $this->getDependencyConfig(),
        ]);

        if ($model) {
            $data['value'] = $this->resolve($request, $model, $resource);
        }

        return $data;
    }

    /**
     * The rules as the frontend can read them: strings as they are, rule objects that can be
     * written as a string (Rule::in(), Rule::unique(), ...) as that string. Closures and other rule
     * objects are left out: they only run on the backend and would arrive as `{}`.
     */
    protected function rulesForFrontend(array $rules): array
    {
        $readable = [];

        foreach ($rules as $key => $rule) {
            if (is_array($rule)) {
                $rule = $this->rulesForFrontend($rule);
            } elseif ($rule instanceof \Stringable) {
                $rule = (string) $rule;
            } elseif (!is_string($rule)) {
                continue;
            }

            $readable[$key] = $rule;
        }

        return array_is_list($rules) ? array_values($readable) : $readable;
    }

    /**
     * Data callback to compute dynamic data for the component
     */
    protected $dataCallback = null;

    /**
     * Set a callback to compute dynamic data for the component
     *
     * @param callable $callback
     * @return static
     */
    public function withData(callable $callback): static
    {
        $this->dataCallback = $callback;
        return $this;
    }

    /**
     * Run the withData() callback for a model. Fields that expose the result under more than one
     * key override this to compute it once (see CustomComponent).
     */
    protected function evaluateDataCallback(Model $model, ?ResourceInterface $resource): mixed
    {
        return call_user_func($this->dataCallback, $model, $resource);
    }

    protected function getProps(Request $request, ?Model $model, ?ResourceInterface $resource): array
    {
        $props = [];

        if ($this->width !== null) {
            $props['width'] = $this->width;
        }

        if ($this->tabSize !== 4) { // Only include if not default
            $props['tabSize'] = $this->tabSize;
        }

        if ($this->maxHeight !== null) {
            $props['maxHeight'] = $this->maxHeight;
        }

        if ($this->minHeight !== null) {
            $props['minHeight'] = $this->minHeight;
        }

        if ($this->dataCallback !== null && $model !== null) {
            $props['data'] = $this->evaluateDataCallback($model, $resource);
        }

        // Custom field properties
        if ($this->isCustomField) {
            $props['isCustomField'] = true;
        }

        if ($this->componentPath !== null) {
            $props['componentPath'] = $this->componentPath;
        }

        return $props;
    }

    public function getOptions(): array
    {
        return [];
    }

    /**
     * Set the field width
     *
     * @param string $width Width value (e.g., 'full', '1/2', '1/3', '1/4', '2/3', '3/4', or custom CSS value)
     * @return static
     */
    public function width(string $width): static
    {
        $this->width = $width;
        return $this;
    }

    /**
     * Set the tab size for fields that support it
     *
     * @param int $tabSize Tab size value
     * @return static
     */
    public function tabSize(int $tabSize): static
    {
        $this->tabSize = $tabSize;
        return $this;
    }

    /**
     * Set the maximum height for the field
     *
     * @param int|null $maxHeight Maximum height in pixels
     * @return static
     */
    public function maxHeight(?int $maxHeight): static
    {
        $this->maxHeight = $maxHeight;
        return $this;
    }

    /**
     * Set the minimum height for the field
     *
     * @param int|null $minHeight Minimum height in pixels
     * @return static
     */
    public function minHeight(?int $minHeight): static
    {
        $this->minHeight = $minHeight;
        return $this;
    }

    /**
     * Mark this field as a custom field.
     *
     * @param bool $isCustom
     * @return static
     */
    public function customField(bool $isCustom = true): static
    {
        $this->isCustomField = $isCustom;
        return $this;
    }

    /**
     * Set the path to the custom component.
     * This is useful for frontend frameworks that need to dynamically import components.
     *
     * @param string $path Path to the component (e.g., '@/components/fields/MyField.vue')
     * @return static
     */
    public function componentPath(string $path): static
    {
        $this->componentPath = $path;
        $this->isCustomField = true;
        return $this;
    }

    /**
     * Check if this is a custom field.
     *
     * @return bool
     */
    public function isCustomField(): bool
    {
        return $this->isCustomField;
    }

    /**
     * Disable including 'id' in the field's response.
     * Useful for relation fields where you don't want to expose IDs.
     *
     * @return static
     */
    public function withoutId(): static
    {
        $this->includeIdInResponse = false;
        return $this;
    }

    /**
     * Check if 'id' should be included in the field's response.
     *
     * @return bool
     */
    public function shouldIncludeId(): bool
    {
        return $this->includeIdInResponse;
    }

    /**
     * Drop the `id` of each formatted related item when withoutId() is set.
     */
    protected function withoutIdsUnlessIncluded(array $items): array
    {
        if ($this->includeIdInResponse) {
            return $items;
        }

        return array_map(function ($item) {
            unset($item['id']);
            return $item;
        }, $items);
    }

    /**
     * Get the component path.
     *
     * @return string|null
     */
    public function getComponentPath(): ?string
    {
        return $this->componentPath;
    }

    /**
     * Skip filling this field during store/update operations.
     * The field will still be validated and shown on forms,
     * but its value won't be assigned to the model.
     * Use afterSave() to handle the data manually.
     *
     * @param bool $skip
     * @return static
     */
    public function skipFill(bool $skip = true): static
    {
        $this->skipFill = $skip;
        return $this;
    }

    /**
     * Check if this field should skip filling.
     *
     * @return bool
     */
    public function shouldSkipFill(): bool
    {
        return $this->skipFill;
    }

    /**
     * Whether the field's input is an array.
     *
     * Forms are submitted as multipart, which cannot carry an empty array, so the frontend sends
     * the string '[]' instead. For fields that return true here, the persist services turn that
     * string into an empty array before validation.
     *
     * @return bool
     */
    public function expectsArrayInput(): bool
    {
        return false;
    }

    /**
     * What an empty array input ('[]') becomes before validation, for fields that expect an array.
     *
     * @return mixed
     */
    public function emptyArrayInputValue(): mixed
    {
        return [];
    }

    /**
     * Mark this field as exportable.
     * Useful for relation fields that are normally excluded from export.
     *
     * @param bool $exportable
     * @return static
     */
    public function exportable(bool $exportable = true): static
    {
        $this->exportable = $exportable;
        return $this;
    }

    /**
     * Check if this field is marked as exportable.
     *
     * @return bool
     */
    public function isExportable(): bool
    {
        return $this->exportable;
    }

    /**
     * Set the attribute to use when exporting relation items.
     *
     * @param string $attribute
     * @return static
     */
    public function exportUsing(string $attribute): static
    {
        $this->exportAttribute = $attribute;
        $this->exportable = true;
        return $this;
    }

    /**
     * Get the export attribute.
     *
     * @return string|null
     */
    public function getExportAttribute(): ?string
    {
        return $this->exportAttribute;
    }

    /**
     * Set the separator for joining multiple values in export.
     *
     * @param string $separator
     * @return static
     */
    public function exportSeparator(string $separator): static
    {
        $this->exportSeparator = $separator;
        return $this;
    }

    /**
     * Get the export separator.
     *
     * @return string
     */
    public function getExportSeparator(): string
    {
        return $this->exportSeparator;
    }

    /**
     * Set maximum items to include in export.
     *
     * @param int|null $limit
     * @return static
     */
    public function exportLimit(?int $limit): static
    {
        $this->exportLimit = $limit;
        return $this;
    }

    /**
     * Get the export limit.
     *
     * @return int|null
     */
    public function getExportLimit(): ?int
    {
        return $this->exportLimit;
    }

    /**
     * Set the field to full width
     *
     * @return static
     */
    public function fullWidth(): static
    {
        return $this->width('full');
    }

    /**
     * Set the field to half width
     *
     * @return static
     */
    public function halfWidth(): static
    {
        return $this->width('1/2');
    }

    /**
     * Set the field to one third width
     *
     * @return static
     */
    public function oneThirdWidth(): static
    {
        return $this->width('1/3');
    }

    /**
     * Set the field to two thirds width
     *
     * @return static
     */
    public function twoThirdsWidth(): static
    {
        return $this->width('2/3');
    }

    /**
     * Set the field to one quarter width
     *
     * @return static
     */
    public function oneQuarterWidth(): static
    {
        return $this->width('1/4');
    }

    /**
     * Set the field to three quarters width
     *
     * @return static
     */
    public function threeQuartersWidth(): static
    {
        return $this->width('3/4');
    }

    /**
     * Define a callback to compute the display value.
     * For non-relation fields, also marks the field as computed (read-only, hidden from forms).
     * For relation fields, only customizes the display label of the related model.
     *
     * Non-relation callback receives: ($model, $resource)
     * Relation callback receives: ($relatedModel)
     *
     * @param callable $callback
     * @return static
     */
    public function displayUsing(callable $callback): static
    {
        $this->displayCallback = $callback;

        if (!$this->isRelationship) {
            $this->computed();
        }

        return $this;
    }

    /**
     * Mark this field as computed (not stored in database)
     *
     * @param bool $computed
     * @return static
     */
    public function computed(bool $computed = true): static
    {
        $this->computed = $computed;

        if ($computed) {
            // Computed fields are read-only and only shown on index and detail
            $this->readonly();
            $this->hideFromCreation();
            $this->hideFromUpdate();
        }

        return $this;
    }

    /**
     * Check if this is a computed field
     *
     * @return bool
     */
    public function isComputed(): bool
    {
        return $this->computed;
    }

    /**
     * Mark this field as virtual.
     * Virtual fields are included in forms and validation but are NOT persisted to the database.
     * Use this for flags/parameters consumed by beforeStore/beforeUpdate hooks via $request->input().
     *
     * @param bool $virtual
     * @return static
     */
    public function virtual(bool $virtual = true): static
    {
        $this->virtual = $virtual;
        $this->skipFill = true;

        return $this;
    }

    /**
     * Check if this is a virtual field.
     *
     * @return bool
     */
    public function isVirtual(): bool
    {
        return $this->virtual;
    }

    /**
     * Get the columns this field needs for SELECT queries.
     * Override in relationship fields to return appropriate columns.
     *
     * @param string $modelClass The parent model class
     * @return array Array of column names
     */
    public function getColumnsForSelect(string $modelClass): array
    {
        // Virtual fields don't map to database columns
        if ($this->virtual) {
            return [];
        }

        // Regular fields just need their attribute
        $attribute = $this->getAttribute();

        if (!$attribute) {
            return [];
        }

        // A computed (displayUsing) field may be named after a column its callback reads,
        // or after nothing at all. Only a real column may go in the SELECT: MySQL and
        // PostgreSQL reject an unknown one (SQLite reads it as a string literal).
        if ($this->computed && !static::isTableColumn($modelClass, $attribute)) {
            return [];
        }

        return [$attribute];
    }

    /**
     * Column listings already read, per connection and table.
     *
     * @var \WeakMap<\Illuminate\Database\Connection, array<string, array<int, string>>>|null
     */
    private static ?\WeakMap $tableColumns = null;

    /**
     * Whether the model's table has the given column. When the schema cannot be read
     * the column is assumed to exist, as before.
     */
    protected static function isTableColumn(string $modelClass, string $column): bool
    {
        try {
            $model = new $modelClass;
            $connection = $model->getConnection();
            $table = $model->getTable();

            self::$tableColumns ??= new \WeakMap();
            $listed = self::$tableColumns[$connection] ?? [];

            if (!isset($listed[$table])) {
                $listed[$table] = array_map('strtolower', $connection->getSchemaBuilder()->getColumnListing($table));
                self::$tableColumns[$connection] = $listed;
            }
        } catch (\Throwable) {
            return true;
        }

        // An empty listing means the table could not be found: keep the column.
        return $listed[$table] === [] || in_array(strtolower($column), $listed[$table], true);
    }

    /**
     * Columns to exclude from the related model.
     */
    protected ?array $exceptColumns = null;

    /**
     * Field keys/relations to exclude from the related model.
     */
    protected ?array $exceptFieldKeys = null;

    /**
     * Exclude specific columns from the related model selection.
     * Requires a resource to be set.
     *
     * @param array $columns Column names to exclude
     * @return static
     */
    public function except(array $columns): static
    {
        $this->exceptColumns = $columns;
        return $this;
    }

    /**
     * Exclude specific fields from the related model by key or relation name.
     * This excludes both the field columns AND their eager loading.
     *
     * @param array $fieldKeys Field keys or relation names to exclude
     * @return static
     */
    public function exceptFields(array $fieldKeys): static
    {
        $this->exceptFieldKeys = $fieldKeys;
        return $this;
    }

    /**
     * Get the excluded field keys.
     */
    public function getExceptFieldKeys(): ?array
    {
        return $this->exceptFieldKeys;
    }

    /**
     * Get columns to select from the related model when eager loading.
     * Override in relationship fields to customize eager loading.
     *
     * @param Request $request
     * @return array|null Columns array, or null to select all
     */
    public function getRelatedColumns(Request $request): ?array
    {
        // If a field has a resource, use its columns
        if ($this->getResource()) {
            $resourceClass = $this->getResource();

            // Verify the resource class implements ResourceInterface (is a Nadota Resource)
            if (!is_subclass_of($resourceClass, ResourceInterface::class)) {
                return null;
            }

            $resource = new $resourceClass;

            // Get filtered fields (excluding exceptFieldKeys)
            $fields = $this->getFilteredResourceFields($resource, $request);

            // Get columns from filtered fields
            $columns = collect($fields)
                ->filter(fn($field) => $field->isAppliedInShowQuery())
                ->flatMap(fn($field) => $field->getColumnsForSelect($resource->model))
                ->filter()
                ->unique()
                ->values()
                ->toArray();

            // Always include a primary key
            $columns = array_unique([...$columns, $resourceClass::$attributeKey]);

            // Apply except column filter if set
            if ($this->exceptColumns !== null) {
                $columns = array_values(array_diff($columns, $this->exceptColumns));
            }

            return $columns;
        }

        // Default: select all columns
        return null;
    }

    /**
     * Get resource fields filtered by exceptFieldKeys.
     * Uses flattenFields to extract fields from sections.
     */
    protected function getFilteredResourceFields($resource, Request $request): array
    {
        // Use flattenFields if available (for Resources with sections support)
        $fields = method_exists($resource, 'flattenFields')
            ? $resource->flattenFields($request)->toArray()
            : $resource->fields($request);

        if ($this->exceptFieldKeys === null) {
            return $fields;
        }

        return collect($fields)
            ->filter(function ($field) {
                $key = $field->key();
                $relation = method_exists($field, 'getRelation') ? $field->getRelation() : null;

                // Exclude if key or relation matches
                return !in_array($key, $this->exceptFieldKeys) &&
                       ($relation === null || !in_array($relation, $this->exceptFieldKeys));
            })
            ->values()
            ->toArray();
    }

    /**
     * Fill the model attribute with the field's value.
     *
     * The persist services call this for every writable field. A value present in the request goes
     * through resolveForStore() (new model) or resolveForUpdate() (existing model), which convert
     * it to what the column stores. An attribute left out of the request is not touched, except on
     * store, where a field with a default stores its default (unless the new model already holds a
     * value). Computed, readonly and disabled fields are never filled.
     *
     * @param Request $request
     * @param Model $model
     * @return void
     */
    public function fill(Request $request, Model $model): void
    {
        if ($this->isComputed() || $this->isReadonly() || $this->isDisabled()) {
            return;
        }

        $attribute = $this->getAttribute();
        $resource = $request instanceof NadotaRequest ? $request->findResource() : null;
        $resolveMethod = $model->exists ? 'resolveForUpdate' : 'resolveForStore';

        if ($request->exists($attribute)) {
            $value = $this->valueForFill($request);
        } elseif (!$model->exists && $this->hasDefault() && $model->{$attribute} === null) {
            // A value a beforeStore() hook or the model's $attributes already set wins
            $value = $this->resolveDefault($request, $model, $resource);
        } else {
            return;
        }

        $model->{$attribute} = $this->{$resolveMethod}($request, $model, $resource, $value);
    }

    /**
     * The request value fill() stores (before resolveForStore()/resolveForUpdate()).
     *
     * @param Request $request
     * @return mixed
     */
    protected function valueForFill(Request $request): mixed
    {
        return $request->input($this->getAttribute());
    }

    /**
     * Perform operations before the model is saved.
     *
     * Override this method to add custom pre-save logic.
     *
     * @param Request $request The current request
     * @param Model $model The model being saved
     * @param string $operation The operation type: 'store' or 'update'
     * @return void
     */
    public function beforeSave(Request $request, Model $model, string $operation): void
    {
        // Override in child classes if needed
    }

    /**
     * Perform operations after the model is saved.
     *
     * Override this method to handle relationships or other
     * operations that require the model to have an ID.
     *
     * @param Request $request The current request
     * @param Model $model The saved model (with ID)
     * @return void
     */
    public function afterSave(Request $request, Model $model): void
    {
        // Override in child classes if needed
    }

    /**
     * Resolve the field value for export.
     *
     * Override this method in fields that need to transform values
     * for export (e.g., Select fields converting value to label).
     *
     * @param Request $request
     * @param Model $model
     * @param ResourceInterface|null $resource
     * @return mixed
     */
    public function resolveForExport(Request $request, Model $model, ?ResourceInterface $resource): mixed
    {
        // Default: use standard resolve
        return $this->resolve($request, $model, $resource);
    }

    /**
     * A label as the export writes it: in the language the export was asked in
     * (EXPORT_LOCALE), or as it is when it has no translation.
     */
    protected function translateExportLabel(string $label, Request $request): string
    {
        $text = __($label, [], $request->attributes->get(self::EXPORT_LOCALE));

        // A label with the name of a language file ('auth') gives the whole file
        return is_string($text) && $text !== '' ? $text : $label;
    }

    /**
     * Determine if this field supports the afterSave callback.
     *
     * Fields that manage relationships or need the model ID
     * should return true.
     *
     * @return bool
     */
    public function supportsAfterSave(): bool
    {
        return false;
    }
}
