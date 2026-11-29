<?php

namespace SchoolAid\Nadota\Http\Fields\Relations;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo as EloquentBelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo as EloquentMorphTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use SchoolAid\Nadota\Contracts\ResourceInterface;
use SchoolAid\Nadota\Http\Fields\Enums\FieldType;
use SchoolAid\Nadota\Http\Fields\Field;
use SchoolAid\Nadota\Http\Resources\RelationResource;

class BelongsTo extends Field
{
    /**
     * The foreign key attribute name.
     * If not set, it will be inferred from the relation name.
     */
    protected ?string $foreignKeyAttribute = null;

    /**
     * The related model class (for validation and options).
     */
    public ?string $relatedModelClass = null;

    /**
     * Custom fields to select from the related model.
     */
    protected ?array $customFields = null;

    /**
     * Whether to include fields in the response.
     * Default false for lighter responses. Use ->withFields() to enable.
     */
    protected bool $withFields = false;

    /**
     * Create a new BelongsTo field.
     *
     * @param string|null $name Display the name for the field
     * @param string $relation The relation method name on the model (e.g., 'user', 'category')
     * @param string|null $resource The resource class for the related model
     */
    public function __construct(?string $name, string $relation, ?string $resource = null)
    {
        // Infer the foreign key attribute from the relation name (e.g., 'user' -> 'user_id')
        $attribute = Str::snake($relation) . '_id';

        parent::__construct($name, $attribute, FieldType::BELONGS_TO->value, static::safeConfig('nadota.fields.belongsTo.component', 'FieldBelongsTo'));
        $this->relation($relation);

        $this->isRelationship = true;

        if ($resource) {
            $this->resource($resource);
        }
    }

    /**
     * Set a custom foreign key attribute if it doesn't follow the convention.
     *
     * @param string $foreignKey The foreign key column name (e.g., 'created_by_user_id')
     * @return static
     */
    public function foreignKey(string $foreignKey): static
    {
        $this->foreignKeyAttribute = $foreignKey;
        $this->fieldData->attribute = $foreignKey;
        return $this;
    }

    /**
     * Get the foreign key attribute name.
     *
     * @return string
     */
    public function getForeignKey(): string
    {
        return $this->foreignKeyAttribute ?? $this->getAttribute();
    }

    /**
     * Resolve the foreign key from the Eloquent relationship.
     *
     * @param string $modelClass The parent model class
     * @return string The actual foreign key column name
     */
    public function resolveForeignKeyFromModel(string $modelClass): string
    {
        // If a custom foreign key was set, use it
        if ($this->foreignKeyAttribute !== null) {
            return $this->foreignKeyAttribute;
        }

        try {
            $model = new $modelClass;
            $relationName = $this->getRelation();

            if (method_exists($model, $relationName)) {
                $relation = $model->{$relationName}();

                if ($relation instanceof \Illuminate\Database\Eloquent\Relations\BelongsTo) {
                    return $relation->getForeignKeyName();
                }
            }
        } catch (\Throwable $e) {
            // Fall back to the inferred attribute
        }

        return $this->getAttribute();
    }

    /**
     * Get the columns this field needs for SELECT queries.
     * Returns the resolved foreign key from the Eloquent relationship.
     *
     * @param string $modelClass The parent model class
     * @return array
     */
    public function getColumnsForSelect(string $modelClass): array
    {
        return [$this->resolveForeignKeyFromModel($modelClass)];
    }

    /**
     * Set custom fields to select from the related model.
     *
     * @param array $fields Array of Field instances
     * @return static
     */
    public function fields(array $fields): static
    {
        $this->customFields = $fields;
        return $this;
    }

    /**
     * Enable including fields in the response.
     *
     * @param bool $value
     * @return static
     */
    public function withFields(bool $value = true): static
    {
        $this->withFields = $value;
        return $this;
    }

    /**
     * Resolve the field value for display.
     *
     * @param Request $request
     * @param Model $model
     * @param ResourceInterface|null $resource
     * @return mixed
     */
    public function resolve(Request $request, Model $model, ?ResourceInterface $resource): mixed
    {
        $relationName = $this->getRelation();

        // Try to get the relation - if it returns a non-Model value, the relation might not exist
        if (!method_exists($model, $relationName)) {
            return null;
        }

        $relatedModel = $model->{$relationName};

        // Relacionado soft-deleted (ver loadsTrashed): la carga anticipada del resource ya lo trae
        // (ManagesRelationLoading), pero la perezosa o una restricción propia del resource no. Si la
        // FK tiene valor y no llegó nada, se busca de nuevo con withTrashed.
        if (!$relatedModel instanceof Model) {
            $relation = $model->{$relationName}();
            if (static::loadsTrashed($relation) && $model->getAttribute($relation->getForeignKeyName()) !== null) {
                $relatedModel = $relation->withTrashed()->first();
                $model->setRelation($relationName, $relatedModel);
            }
        }

        // Ensure we have a Model instance, not a scalar value (like FK id)
        if (!$relatedModel instanceof Model) {
            if ($this->hasDefault()) {
                return $this->resolveDefault($request, $model, $resource);
            }
            return null;
        }

        // If we have a resource, format with fields
        if ($this->getResource()) {
            $resourceClass = $this->getResource();

            // Verify it's a valid Nadota Resource
            if (!is_subclass_of($resourceClass, ResourceInterface::class)) {
                return $this->formatBasic($relatedModel);
            }

            $relatedResource = new $resourceClass;
            return $this->formatWithResource($relatedModel, $relatedResource, $request);
        }

        // Otherwise, return basic formatting
        return $this->formatBasic($relatedModel);
    }

    /**
     * Si la relación debe cargar también los registros soft-deleted.
     *
     * Un BelongsTo apunta a un solo registro: si está borrado (soft), el valor del field sigue siendo
     * ese registro, con su `deletedAt`. Antes resolvía null y el form de edición mandaba la FK vacía,
     * así que guardar la borraba. MorphTo queda fuera (sus tipos pueden no usar SoftDeletes).
     */
    public static function loadsTrashed(mixed $relation): bool
    {
        return $relation instanceof EloquentBelongsTo
            && !$relation instanceof EloquentMorphTo
            && in_array(SoftDeletes::class, class_uses_recursive($relation->getRelated()), true);
    }

    /**
     * Format related model using resource fields.
     */
    protected function formatWithResource(Model $item, ResourceInterface $resource, Request $request): array
    {
        // Use custom fields if provided, otherwise use resource's index fields
        $fields = $this->customFields !== null
            ? collect($this->customFields)
            : collect($resource->fieldsForIndex($request));

        $relationResource = RelationResource::make($fields, $resource, $this->exceptFieldKeys)
            ->withLabelResolver(fn($model, $res) => $this->resolveLabel($model, $res))
            ->withoutPermissions();

        // Only include fields if explicitly enabled
        if (!$this->withFields) {
            $relationResource->withoutFields();
        }

        return $relationResource->formatItem($item, $request);
    }

    /**
     * Format related model without resource (basic formatting).
     * Uses same structure as index/show for consistency.
     */
    protected function formatBasic(Model $item): array
    {
        return [
            'id' => $item->getKey(),
            'label' => $this->resolveLabel($item, null),
            'resource' => null,
            'deletedAt' => $item->deleted_at ?? null,
        ];
    }

    /**
     * Resolve display label for the related model.
     */
    protected function resolveLabel(Model $item, ?ResourceInterface $resource): mixed
    {
        // Priority 1: Display callback set on the field
        if ($this->hasDisplayCallback()) {
            return $this->resolveDisplay($item);
        }

        // Priority 2: Display attribute set on the field
        if ($this->displayAttribute) {
            return $item->{$this->displayAttribute} ?? $item->getKey();
        }

        // Priority 3: Resource's displayLabel method
        if ($resource && method_exists($resource, 'displayLabel')) {
            return $resource->displayLabel($item);
        }

        // Fallback: primary key
        return $item->getKey();
    }

    public function applySorting(Builder $query, $sortDirection, $modelInstance): Builder
    {
        $relation = $modelInstance->{$this->getRelation()}();
        $relatedTable = $relation->getRelated()->getTable();
        $modelTable = $modelInstance->getTable();

        $foreignKey = $relation->getForeignKeyName();
        $relatedKey = $relation->getOwnerKeyName();
        $displayField = $this->getAttributeForDisplay() ?? $relatedKey;

        // Order by a correlated subquery instead of joining: a join would make the
        // unqualified SELECT columns and WHERE clauses of the index ambiguous, and
        // replacing the SELECT with "table.*" dropped withCount/withExists columns.
        // The alias keeps a self-referencing BelongsTo apart from the parent table.
        // Like the join it replaces, it ignores the related model's global scopes.
        $alias = 'nadota_sort_' . $relatedTable;
        $sortValue = $query->getQuery()->newQuery()
            ->from("$relatedTable as $alias")
            ->select("$alias.$displayField")
            ->whereColumn("$alias.$relatedKey", "$modelTable.$foreignKey")
            ->limit(1);

        return $query->orderBy($sortValue, $sortDirection);
    }

    /**
     * Set the related model class.
     * Adds an exists validation rule (see getRules()).
     *
     * @param string $modelClass
     * @return static
     */
    public function relatedModel(string $modelClass): static
    {
        $this->relatedModelClass = $modelClass;
        $this->relatedModel = $modelClass;
        $this->isRelationship = true;

        return $this;
    }

    /**
     * The field's rules, then `exists:{table},{key}` for the relatedModel(). Built here rather than
     * pushed when relatedModel() is called, so a later required()/nullable() goes before it: an
     * empty required value reports only that it is required. Not added when the field declares an
     * `exists` rule of its own.
     */
    public function getRules(): array
    {
        $rules = parent::getRules();

        if ($this->relatedModelClass === null || !class_exists($this->relatedModelClass)) {
            return $rules;
        }

        foreach ($rules as $rule) {
            if ((is_string($rule) && str_starts_with($rule, 'exists:')) || $rule instanceof \Illuminate\Validation\Rules\Exists) {
                return $rules;
            }
        }

        $related = new $this->relatedModelClass();
        $existsRule = "exists:{$related->getTable()},{$related->getKeyName()}";

        return [...$rules, $existsRule];
    }

    /**
     * Context rules go after the base ones: the exists rule is moved back to the end, after a
     * `required` that only applies on store or update.
     */
    public function getRulesFor(bool $isUpdate): array
    {
        $rules = parent::getRulesFor($isUpdate);
        $exists = array_values(array_filter($rules, fn ($rule) => is_string($rule) && str_starts_with($rule, 'exists:')));

        if (count($exists) !== 1) {
            return $rules;
        }

        return [...array_values(array_filter($rules, fn ($rule) => $rule !== $exists[0])), $exists[0]];
    }

    /**
     * Set the display attribute for the relation.
     * Alias for displayAttribute() method for API consistency.
     *
     * @param string $attribute
     * @return static
     */
    public function relationAttribute(string $attribute): static
    {
        return $this->displayAttribute($attribute);
    }

    /**
     * Get the relation type.
     *
     * @return string
     */
    public function relationType(): string
    {
        return 'belongsTo';
    }

    /**
     * Every relation field names its exact relation in props.relationType (`type` is the UI family).
     */
    protected function getProps(Request $request, ?Model $model, ?ResourceInterface $resource): array
    {
        return array_merge(parent::getProps($request, $model, $resource), [
            'relationType' => $this->relationType(),
        ]);
    }

    /**
     * Check if this field is a BelongsTo relationship.
     * Used by ResourceExportable to determine if field should be included in exports.
     *
     * @return bool
     */
    public function isBelongsTo(): bool
    {
        return true;
    }

    /**
     * Resolve the field value for export.
     * Returns the display label instead of the full relation object.
     *
     * @param Request $request
     * @param Model $model
     * @param ResourceInterface|null $resource
     * @return mixed
     */
    public function resolveForExport(Request $request, Model $model, ?ResourceInterface $resource): mixed
    {
        $relationName = $this->getRelation();

        if (!method_exists($model, $relationName)) {
            return null;
        }

        $relatedModel = $model->{$relationName};

        if (!$relatedModel instanceof Model) {
            return null;
        }

        // Use the field's own related resource, not the parent resource.
        // Passing the parent resource causes displayLabel() to be called on the
        // wrong resource type, producing incorrect or empty labels.
        $relatedResourceClass = $this->getResource();
        $relatedResource = $relatedResourceClass ? new $relatedResourceClass() : null;

        return $this->resolveLabel($relatedModel, $relatedResource);
    }

    /**
     * Fill the model with the foreign key value.
     *
     * This method resolves the actual foreign key from the Eloquent relationship
     * and sets it on the model, handling cases where the field attribute differs
     * from the actual database column.
     *
     * @param Request $request
     * @param Model $model
     * @return void
     */
    public function fill(Request $request, Model $model): void
    {
        // Don't fill if readonly or disabled
        if ($this->isReadonly() || $this->isDisabled()) {
            return;
        }

        $requestAttribute = $this->getAttribute();

        // Check if the value exists in the request
        if (!$request->has($requestAttribute)) {
            return;
        }

        $value = $request->input($requestAttribute);

        // Resolve the actual foreign key from the Eloquent relationship
        $foreignKey = $this->resolveForeignKeyFromModel(get_class($model));

        // Set the foreign key on the model
        $model->{$foreignKey} = $value;
    }

    /**
     * Get the actual foreign key attribute for validation and storage.
     *
     * @param string $modelClass The parent model class
     * @return string
     */
    public function getStorageAttribute(string $modelClass): string
    {
        return $this->resolveForeignKeyFromModel($modelClass);
    }

    /**
     * Get options for select component.
     * Fetches all records from the related model.
     *
     * @return array
     */
    public function getOptions(): array
    {
        if (!$this->relatedModelClass) {
            return [];
        }

        $displayAttribute = $this->displayAttribute ?? 'name';
        $modelClass = $this->relatedModelClass;

        return $modelClass::query()
            ->get()
            ->map(function ($item) use ($displayAttribute) {
                return [
                    'value' => $item->getKey(),
                    'label' => $item->{$displayAttribute} ?? $item->getKey(),
                ];
            })
            ->toArray();
    }
}
