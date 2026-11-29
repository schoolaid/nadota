<?php

namespace SchoolAid\Nadota\Http\Fields\Relations;

use Closure;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use SchoolAid\Nadota\Contracts\ResourceInterface;
use SchoolAid\Nadota\Http\Fields\Enums\FieldType;
use SchoolAid\Nadota\Http\Fields\Field;
use SchoolAid\Nadota\Http\Fields\Traits\ManagesAttachments;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;
use SchoolAid\Nadota\Http\Resources\RelationResource;
use SchoolAid\Nadota\Http\Fields\Traits\LimitsInlineRelation;

class BelongsToMany extends Field
{
    use ManagesAttachments, LimitsInlineRelation;
    /**
     * Maximum number of related items to show (when not paginated); null shows all.
     */
    protected ?int $limit = null;

    /**
     * Whether to show as paginated list.
     */
    protected bool $paginated = false;

    /**
     * Order by field for the relation.
     */
    protected ?string $orderBy = null;

    /**
     * Order direction for the relation.
     */
    protected string $orderDirection = 'desc';

    /**
     * Custom fields to display for the relation.
     */
    protected ?array $customFields = null;

    /**
     * Whether to include fields in the response.
     * Default false for lighter responses. Use ->withFields() to enable.
     */
    protected bool $withFields = false;

    /**
     * Pivot columns to include in the response.
     */
    protected array $pivotColumns = [];

    /**
     * Pivot fields for forms (Field instances).
     */
    protected array $pivotFields = [];

    /**
     * Whether to include pivot data in the response.
     */
    protected bool $withPivot = false;

    /**
     * Whether to allow creating new related items from this field.
     */
    protected bool $canCreate = false;

    /**
     * Whether to auto-attach newly created items.
     */
    protected bool $autoAttach = true;

    /**
     * Whether to include timestamps from pivot table.
     */
    protected bool $withTimestamps = false;

    /**
     * Default values for pivot fields based on related item ID.
     * Can be:
     * - Array mapping IDs to pivot values: [1 => ['permission_text' => 'Value A'], 2 => [...]]
     * - Callback with '*' key for dynamic resolution: ['*' => fn($item) => ['permission_text' => $item->default_text]]
     */
    protected array $pivotDefaults = [];

    /**
     * Callback for dynamic pivot defaults resolution.
     */
    protected $pivotDefaultsCallback = null;

    /**
     * Create a new BelongsToMany field.
     *
     * @param string $name Display name for the field
     * @param string $relation Relation method name on the model
     * @param string|null $resource The resource class for the related model
     */
    public function __construct(string $name, string $relation, ?string $resource = null)
    {
        parent::__construct($name, '', FieldType::BELONGS_TO_MANY->value, static::safeConfig('nadota.fields.belongsToMany.component', 'FieldBelongsToMany'));
        $this->relation($relation);
        $this->isRelationship = true;

        // Set key to relation name for URL generation (attribute stays empty to avoid column selection)
        $this->fieldData->key = $relation;

        // BelongsToMany should not show on index by default
        $this->showOnIndex = false;
        $this->showOnDetail = true;
        $this->showOnCreation = true;
        $this->showOnUpdate = true;

        // Loaded with the index query only when shown on the index (fieldsForIndex), so a
        // to-many column on the index is eager loaded instead of queried per row
        $this->applyInIndexQuery = true;
        $this->applyInShowQuery = true;

        if ($resource) {
            $this->resource($resource);
        }
    }

    /**
     * Set the limit for related items.
     *
     * @param int|null $limit
     * @return static
     */
    public function limit(?int $limit): static
    {
        $this->limit = $limit;
        return $this;
    }

    /**
     * Set the order for related items.
     *
     * @param string $field
     * @param string $direction
     * @return static
     */
    public function orderBy(string $field, string $direction = 'desc'): static
    {
        $this->orderBy = $field;
        $this->orderDirection = $direction;
        return $this;
    }

    /**
     * Enable pagination for this field.
     *
     * @param bool $paginated
     * @return static
     */
    public function paginated(bool $paginated = true): static
    {
        $this->paginated = $paginated;
        return $this;
    }

    /**
     * Set custom fields to display for the relation.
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
     * Set pivot columns to include in the response.
     *
     * @param array $columns Column names from the pivot table
     * @return static
     */
    public function withPivot(array $columns = []): static
    {
        $this->withPivot = true;
        $this->pivotColumns = $columns;
        return $this;
    }

    /**
     * Set pivot fields for forms.
     *
     * @param array $fields Array of Field instances for pivot data
     * @return static
     */
    public function pivotFields(array $fields): static
    {
        $this->pivotFields = $fields;

        // Extract column names from fields for withPivot
        foreach ($fields as $field) {
            $attribute = $field->getAttribute();
            if ($attribute && !in_array($attribute, $this->pivotColumns)) {
                $this->pivotColumns[] = $attribute;
            }
        }

        $this->withPivot = true;
        return $this;
    }

    /**
     * Include timestamps from pivot table.
     *
     * @param bool $withTimestamps
     * @return static
     */
    public function withTimestamps(bool $withTimestamps = true): static
    {
        $this->withTimestamps = $withTimestamps;
        return $this;
    }

    /**
     * Enable or disable creation of new related items.
     *
     * @param bool $canCreate
     * @return static
     */
    public function canCreate(bool $canCreate = true): static
    {
        $this->canCreate = $canCreate;
        return $this;
    }

    /**
     * Enable or disable auto-attach of newly created items.
     *
     * @param bool $autoAttach
     * @return static
     */
    public function autoAttach(bool $autoAttach = true): static
    {
        $this->autoAttach = $autoAttach;
        return $this;
    }

    /**
     * Set default values for pivot fields based on related item selection.
     *
     * Supports two formats:
     * 1. Static mapping by ID:
     *    ->pivotDefaults([
     *        1 => ['permission_text' => 'Permission for type 1'],
     *        2 => ['permission_text' => 'Permission for type 2'],
     *    ])
     *
     * 2. Dynamic callback (uses '*' key):
     *    ->pivotDefaults([
     *        '*' => fn($item) => ['permission_text' => $item->default_permission_text],
     *    ])
     *
     * 3. Mixed (specific IDs + fallback callback):
     *    ->pivotDefaults([
     *        1 => ['permission_text' => 'Specific value'],
     *        '*' => fn($item) => ['permission_text' => $item->default_text],
     *    ])
     *
     * @param array $defaults Mapping of IDs to pivot default values
     * @return static
     */
    public function pivotDefaults(array $defaults): static
    {
        // Extract callback if present
        if (isset($defaults['*'])) {
            $this->pivotDefaultsCallback = $defaults['*'];
            unset($defaults['*']);
        }

        $this->pivotDefaults = $defaults;
        return $this;
    }

    /**
     * Get the static pivot defaults mapping.
     *
     * @return array
     */
    public function getPivotDefaults(): array
    {
        return $this->pivotDefaults;
    }

    /**
     * Check if pivot defaults are configured.
     *
     * @return bool
     */
    public function hasPivotDefaults(): bool
    {
        return !empty($this->pivotDefaults) || $this->pivotDefaultsCallback !== null;
    }

    /**
     * Resolve pivot defaults for a specific related item.
     *
     * @param Model|int|string $item The related model or its ID
     * @return array|null The pivot defaults for this item, or null if none
     */
    public function resolvePivotDefaults($item): ?array
    {
        $id = $item instanceof Model ? $item->getKey() : $item;

        // First check static mapping
        if (isset($this->pivotDefaults[$id])) {
            return $this->pivotDefaults[$id];
        }

        // Then try callback if available and we have a model
        if ($this->pivotDefaultsCallback !== null && $item instanceof Model) {
            return call_user_func($this->pivotDefaultsCallback, $item);
        }

        return null;
    }

    /**
     * Resolve all pivot defaults for the frontend.
     * For static mappings, returns them directly.
     * For callbacks, we need to resolve them when options are loaded.
     *
     * @return array
     */
    public function getResolvedPivotDefaults(): array
    {
        return [
            'static' => $this->pivotDefaults,
            'hasDynamicResolver' => $this->pivotDefaultsCallback !== null,
        ];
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
        $isForm = $this->isEditFormRequest($request);

        // If paginated, return empty structure - data will be loaded via pagination endpoint
        if ($this->paginated && !$isForm) {
            return $this->getEmptyPaginatedResponse();
        }

        if (!method_exists($model, $relationName)) {
            return [];
        }

        if ($isForm) {
            // The edit form sends the list back and afterSave() syncs it: a list cut by limit()
            // or paginated() would detach everything left out. The form always gets every item.
            $this->hasMoreItems = false;
            $query = $model->{$relationName}();

            if (!empty($pivotColumns = $this->getPivotColumns())) {
                $query->withPivot($pivotColumns);
            }

            if ($this->orderBy !== null) {
                $query->orderBy(
                    str_contains($this->orderBy, '.') ? $this->orderBy : $query->getRelated()->qualifyColumn($this->orderBy),
                    $this->orderDirection
                );
            }

            $relatedItems = $query->get();
        } else {
            // Eager-loaded relation when available (avoids N+1), trimmed to limit()
            $relatedItems = $this->resolveInlineItems($model, $relationName);
        }

        // Ensure we have a collection
        if (!$relatedItems instanceof Collection) {
            return [];
        }

        // If we have a resource, format each item with its fields
        if ($this->getResource()) {
            $resourceClass = $this->getResource();

            // Verify it's a valid Nadota Resource
            if (!is_subclass_of($resourceClass, ResourceInterface::class)) {
                return $this->formatBasic($relatedItems);
            }

            $relatedResource = new $resourceClass;

            return $this->formatWithResource($relatedItems, $relatedResource, $request);
        }

        // Otherwise, return raw data with basic formatting
        return $this->formatBasic($relatedItems);
    }

    /**
     * Resolve the field value for export.
     * Flattens the relation to a comma-separated string.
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
            return '';
        }

        // Get related items (query fresh to avoid pagination issues)
        $query = $model->{$relationName}();

        // Apply limit if set
        if ($this->exportLimit !== null) {
            $query->limit($this->exportLimit);
        }

        $items = $query->get();

        if ($items->isEmpty()) {
            return '';
        }

        // Determine which attribute to use
        $attribute = $this->exportAttribute ?? $this->displayAttribute ?? $this->guessDisplayAttribute($items->first());

        // Extract values and join
        return $items
            ->map(fn($item) => $item->{$attribute} ?? $item->getKey())
            ->filter()
            ->implode($this->exportSeparator);
    }

    /**
     * Guess the best display attribute for export.
     *
     * @param Model $item
     * @return string
     */
    protected function guessDisplayAttribute(Model $item): string
    {
        $commonAttributes = ['name', 'title', 'label', 'display_name', 'full_name', 'email'];

        foreach ($commonAttributes as $attr) {
            if (isset($item->{$attr})) {
                return $attr;
            }
        }

        return $item->getKeyName();
    }

    /**
     * Get empty response structure for paginated fields.
     *
     * @return array
     */
    protected function getEmptyPaginatedResponse(): array
    {
        return [
            'data' => [],
            'meta' => [
                'total' => 0,
                'hasMore' => false,
                'paginated' => true,
                'pivotColumns' => $this->withPivot ? $this->pivotColumns : [],
            ]
        ];
    }

    /**
     * Format related items using resource fields.
     *
     * @param Collection $items
     * @param ResourceInterface $resource
     * @param Request $request
     * @return array
     */
    protected function formatWithResource(Collection $items, ResourceInterface $resource, Request $request): array
    {
        // Use custom fields if provided, otherwise use resource's index fields
        $fields = $this->customFields !== null
            ? collect($this->customFields)
            : collect($resource->fieldsForIndex($request));

        $relationResource = RelationResource::make($fields, $resource, $this->exceptFieldKeys)
            ->withLabelResolver(fn($item, $res) => $this->resolveLabel($item, $res));

        // Only include fields if explicitly enabled
        if (!$this->withFields) {
            $relationResource->withoutFields();
        }

        if (!$this->shouldIncludeId()) {
            $relationResource->withoutId();
        }

        // Format with pivot data if enabled
        if ($this->withPivot) {
            $relationResource->withPivotColumns($this->pivotColumns);
        }

        return $relationResource->formatCollection($items, $request, [
            'hasMore' => $this->hasMoreItems,
            'pivotColumns' => $this->withPivot ? $this->pivotColumns : [],
        ]);
    }

    /**
     * Resolve display label for the related model.
     */
    protected function resolveLabel(Model $item, ?ResourceInterface $resource): mixed
    {
        // Priority 1: Display callback set on field
        if ($this->hasDisplayCallback()) {
            return $this->resolveDisplay($item);
        }

        // Priority 2: Display attribute set on field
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

    /**
     * Format related items without resource.
     * Uses same structure as index/show for consistency.
     *
     * @param Collection $items
     * @return array
     */
    protected function formatBasic(Collection $items): array
    {
        return [
            'data' => $this->withoutIdsUnlessIncluded($items->map(function ($item) {
                $data = [
                    'id' => $item->getKey(),
                    'label' => $this->resolveLabelBasic($item),
                    'deletedAt' => $item->deleted_at ?? null,
                ];

                // Include pivot data if enabled
                if ($this->withPivot && $item->pivot) {
                    $data['pivot'] = $this->extractPivotData($item);
                }

                return $data;
            })->toArray()),
            'meta' => [
                'total' => $items->count(),
                'hasMore' => $this->hasMoreItems,
                'pivotColumns' => $this->withPivot ? $this->pivotColumns : [],
            ]
        ];
    }

    /**
     * Resolve label for basic formatting.
     */
    protected function resolveLabelBasic(Model $item): mixed
    {
        if ($this->displayAttribute) {
            return $item->{$this->displayAttribute} ?? $item->getKey();
        }

        // Try common attributes
        $commonAttributes = ['name', 'title', 'label', 'display_name'];
        foreach ($commonAttributes as $attr) {
            if (isset($item->{$attr})) {
                return $item->{$attr};
            }
        }

        return $item->getKey();
    }

    /**
     * Extract pivot data from an item.
     */
    protected function extractPivotData(Model $item): array
    {
        $pivotData = [];

        foreach ($this->pivotColumns as $column) {
            $pivotData[$column] = $item->pivot->{$column} ?? null;
        }

        // Include timestamps if enabled
        if ($this->withTimestamps && $item->pivot) {
            if (isset($item->pivot->created_at)) {
                $pivotData['created_at'] = $item->pivot->created_at;
            }
            if (isset($item->pivot->updated_at)) {
                $pivotData['updated_at'] = $item->pivot->updated_at;
            }
        }

        return $pivotData;
    }

    /**
     * BelongsToMany fields don't apply sorting to the parent query.
     *
     * @param Builder $query
     * @param mixed $sortDirection
     * @param mixed $modelInstance
     * @return Builder
     */
    public function applySorting(Builder $query, $sortDirection, $modelInstance): Builder
    {
        // BelongsToMany doesn't affect parent query sorting
        return $query;
    }

    /**
     * Get props for frontend component.
     *
     * @param Request $request
     * @param Model|null $model
     * @param ResourceInterface|null $resource
     * @return array
     */
    protected function getProps(Request $request, ?Model $model, ?ResourceInterface $resource): array
    {
        $props = parent::getProps($request, $model, $resource);

        $canCreate = $this->resolveCanCreate($request);
        $canAttach = $this->resolveCanAttach($request, $resource, $model);
        $canDetach = $this->resolveCanDetach($request, $resource, $model);

        $props = array_merge($props, [
            'limit' => $this->limit,
            'paginated' => $this->paginated,
            'orderBy' => $this->orderBy,
            'orderDirection' => $this->orderDirection,
            'relationType' => 'belongsToMany',
            'resource' => $this->getResource() ? $this->getResource()::getKey() : null,
            'pivotColumns' => $this->pivotColumns,
            'withPivot' => $this->withPivot,
            'withTimestamps' => $this->withTimestamps,
            'pivotDefaults' => $this->hasPivotDefaults() ? $this->getResolvedPivotDefaults() : null,
            'canCreate' => $canCreate,
            'canAttach' => $canAttach,
            'canDetach' => $canDetach,
            'autoAttach' => $this->autoAttach,
        ]);

        if ($this->attachable) {
            $props['attachment'] = array_merge($this->getAttachmentConfig(), [
                'canAttach' => $canAttach,
                'canDetach' => $canDetach,
            ]);
        }

        if ($resource) {
            $resourceKey = $resource::getKey();
            $fieldKey = $this->key();
            $apiPrefix = static::safeConfig('nadota.api.prefix', 'nadota-api');

            $props['urls'] = [
                'options' => "/{$apiPrefix}/{$resourceKey}/resource/field/{$fieldKey}/options",
            ];

            if ($model) {
                $modelId = $model->getKey();
                $props['urls']['options'] = "/{$apiPrefix}/{$resourceKey}/resource/field/{$fieldKey}/options?resourceId={$modelId}";

                if ($canAttach) {
                    // The show dialog lists this one (only what is not attached yet); without it
                    // it fell back to `options`, which also offers the attached records.
                    $props['urls']['attachable'] = "/{$apiPrefix}/{$resourceKey}/resource/{$modelId}/attachable/{$fieldKey}";
                    $props['urls']['attach'] = "/{$apiPrefix}/{$resourceKey}/resource/{$modelId}/attach/{$fieldKey}";
                    $props['urls']['sync'] = "/{$apiPrefix}/{$resourceKey}/resource/{$modelId}/sync/{$fieldKey}";
                }

                if ($canDetach) {
                    $props['urls']['detach'] = "/{$apiPrefix}/{$resourceKey}/resource/{$modelId}/detach/{$fieldKey}";
                }

                if ($this->paginated) {
                    $props['paginationUrl'] = "/{$apiPrefix}/{$resourceKey}/resource/{$modelId}/relation/{$fieldKey}";
                }

                if ($canCreate) {
                    $relatedResourceClass = $this->getResource();
                    if ($relatedResourceClass) {
                        $relatedResourceKey = $relatedResourceClass::getKey();
                        $frontendPrefix = static::safeConfig('nadota.frontend.prefix', 'resources');

                        $props['createContext'] = [
                            'parentResource' => $resourceKey,
                            'parentId' => $modelId,
                            'relatedResource' => $relatedResourceKey,
                            'relationType' => 'belongsToMany',
                            'autoAttach' => $this->autoAttach,
                            'attachUrl' => "/{$apiPrefix}/{$resourceKey}/resource/{$modelId}/attach/{$fieldKey}",
                            'returnUrl' => "/{$frontendPrefix}/{$resourceKey}/{$modelId}",
                            'createUrl' => "/{$apiPrefix}/{$relatedResourceKey}/resource/create",
                            'storeUrl' => "/{$apiPrefix}/{$relatedResourceKey}/resource",
                        ];
                    }
                }
            }
        }

        return $props;
    }

    /**
     * Resolve whether the current user can create new related items.
     */
    protected function resolveCanCreate(Request $request): bool
    {
        if (!$this->canCreate) {
            return false;
        }

        $relatedResourceClass = $this->getResource();
        if (!$relatedResourceClass || !is_subclass_of($relatedResourceClass, ResourceInterface::class)) {
            return true;
        }

        if (!$request instanceof NadotaRequest) {
            return true;
        }

        $relatedResource = new $relatedResourceClass;
        return $relatedResource->authorizedTo($request, 'create');
    }

    /**
     * Resolve whether the current user can attach items to this relation.
     * Uses the parent resource's policy with field context so policies can
     * implement field-specific methods like attachRoles().
     */
    protected function resolveCanAttach(Request $request, ?ResourceInterface $resource, ?Model $model): bool
    {
        // Without a record (the create form) there is nothing to attach to, and the policy
        // fallback to `update` would get the model class instead of an instance.
        if (!$this->attachable || !$model) {
            return false;
        }

        if (!$resource || !$request instanceof NadotaRequest) {
            return true;
        }

        return $resource->authorizedTo(
            $request,
            'attach',
            $model,
            ['field' => $this->key()]
        );
    }

    /**
     * Resolve whether the current user can detach items from this relation.
     */
    protected function resolveCanDetach(Request $request, ?ResourceInterface $resource, ?Model $model): bool
    {
        // Without a record (the create form) there is nothing to detach to, and the policy
        // fallback to `update` would get the model class instead of an instance.
        if (!$this->attachable || !$model) {
            return false;
        }

        if (!$resource || !$request instanceof NadotaRequest) {
            return true;
        }

        return $resource->authorizedTo(
            $request,
            'detach',
            $model,
            ['field' => $this->key()]
        );
    }

    /**
     * Check if this field is configured for pagination.
     *
     * @return bool
     */
    public function isPaginated(): bool
    {
        return $this->paginated;
    }

    /**
     * Get the configured limit.
     *
     * @return int|null
     */
    public function getLimit(): ?int
    {
        return $this->limit;
    }

    /**
     * Get the configured order by field.
     *
     * @return string|null
     */
    public function getOrderBy(): ?string
    {
        return $this->orderBy;
    }

    /**
     * Get the configured order direction.
     *
     * @return string
     */
    public function getOrderDirection(): string
    {
        return $this->orderDirection;
    }

    /**
     * Get the custom fields configured for this relation.
     *
     * @return array|null
     */
    public function getCustomFields(): ?array
    {
        return $this->customFields;
    }

    /**
     * Check if fields should be included in the response.
     *
     * @return bool
     */
    public function shouldIncludeFields(): bool
    {
        return $this->withFields;
    }

    /**
     * Get the field keys to exclude from the response.
     *
     * @return array|null
     */
    public function getExceptFieldKeys(): ?array
    {
        return $this->exceptFieldKeys ?? null;
    }

    /**
     * Convert field to array representation.
     * Adds pivotFields at the same level as other field properties for consistency.
     *
     * @param NadotaRequest $request
     * @param Model|null $model
     * @param ResourceInterface|null $resource
     * @return array
     */
    public function toArray(NadotaRequest $request, ?Model $model = null, ?ResourceInterface $resource = null): array
    {
        $data = parent::toArray($request, $model, $resource);

        // Add pivot fields at the same level as other fields (not inside props)
        if (!empty($this->pivotFields)) {
            $data['pivotFields'] = collect($this->pivotFields)
                ->map(fn($field) => $field->toArray($request, $model, $resource))
                ->values()
                ->toArray();
        } else {
            $data['pivotFields'] = [];
        }

        return $data;
    }

    /**
     * Fill method for BelongsToMany.
     * BelongsToMany needs the model to be saved first,
     * so actual syncing is done in afterSave().
     *
     * @param Request $request
     * @param Model $model
     * @return void
     */
    public function fill(Request $request, Model $model): void
    {
        // BelongsToMany needs the model to be saved first
        // Actual syncing is handled in afterSave()
    }

    /**
     * Determine if this field supports afterSave callback.
     *
     * @return bool
     */
    public function supportsAfterSave(): bool
    {
        return true;
    }

    /**
     * Whether the field is being resolved for the edit form (`?action=update`), whose list is
     * synced back on save.
     */
    protected function isEditFormRequest(Request $request): bool
    {
        return in_array($request->get('action'), ['update', 'edit'], true);
    }

    /**
     * The records this field may attach: the related resource's options (`optionsQuery()`) and
     * the field's `attachableQuery()`. Same candidates the attachable list offers.
     */
    public function candidatesQuery(Request $request, Model $model): Builder
    {
        $related = $model->{$this->getRelation()}()->getRelated();
        $query = $related->newQuery();

        $resourceClass = $this->getResource();
        if ($resourceClass && $request instanceof NadotaRequest) {
            $resource = new $resourceClass;
            // The related resource's getQuery() first: records it hides (tenant, ownership) are never candidates
            $query = $resource->getQuery($request, $related);

            if (method_exists($resource, 'optionsQuery')) {
                $query = $resource->optionsQuery($query, $request, []);
            }
        }

        if ($callback = $this->getAttachableQueryCallback()) {
            $callback($query);
        }

        return $query;
    }

    /**
     * The links the related model's global scopes hide (linked before a scope applied): the stock
     * edit form never shows them, so it never sends them back. A form save and a sync keep them;
     * nothing the user can't see is removed.
     *
     * @return array<int, mixed>
     */
    public function hiddenAttachedIds(Model $model): array
    {
        if (!$model->exists) {
            return [];
        }

        $relation = $model->{$this->getRelation()}();
        $key = $relation->getRelated()->qualifyColumn($relation->getRelatedKeyName());
        $visible = $model->{$this->getRelation()}()->pluck($key)->map(fn ($id) => (string) $id)->all();

        return $relation->withoutGlobalScopes()->pluck($key)
            ->filter(fn ($id) => !in_array((string) $id, $visible, true))
            ->values()
            ->all();
    }

    /**
     * The application's own check, when it has one: fn (BelongsToMany $field, Request $request,
     * Model $model, array $ids, Closure $default): array, where $default() runs the check below.
     */
    protected static ?Closure $rejectIdsCallback = null;

    /**
     * Replace the check of the ids attach, sync and the form send (null restores it). For an
     * application that already checks them with its own rules, which must stay the authority.
     *
     * ⚠️ A callback must fall back to `$default()` whenever its own check did not run on these ids:
     * returning `[]` accepts anything, ids that do not exist included.
     */
    public static function rejectIdsUsing(?Closure $callback): void
    {
        static::$rejectIdsCallback = $callback;
    }

    /**
     * The ids that are neither candidates nor already attached (a record that stopped being an
     * option can stay). Ids that do not exist are rejected too. rejectIdsUsing() can replace it.
     *
     * @param array<int, mixed> $ids
     * @return array<int, mixed>
     */
    public function rejectedIds(Request $request, Model $model, array $ids): array
    {
        if (static::$rejectIdsCallback) {
            return (static::$rejectIdsCallback)($this, $request, $model, $ids, fn () => $this->defaultRejectedIds($request, $model, $ids));
        }

        return $this->defaultRejectedIds($request, $model, $ids);
    }

    /**
     * @param array<int, mixed> $ids
     * @return array<int, mixed>
     */
    protected function defaultRejectedIds(Request $request, Model $model, array $ids): array
    {
        $sent = array_filter($ids, fn ($id) => is_numeric($id) || is_string($id));
        $ids = array_values(array_unique(array_map('strval', $sent)));

        if (empty($ids)) {
            return [];
        }

        $relation = $model->{$this->getRelation()}();
        $relatedKey = $relation->getRelated()->qualifyColumn($relation->getRelatedKeyName());

        // The links as stored: one the related model's global scopes hide (linked before the scope
        // applied, another tenant's) is sent back by the edit form and is not a new id
        $attached = $model->exists
            ? $relation->withoutGlobalScopes()->whereIn($relatedKey, $ids)->pluck($relatedKey)->map(fn ($id) => (string) $id)->all()
            : [];

        $candidates = $this->candidatesQuery($request, $model)
            ->whereIn($relatedKey, $ids)
            ->pluck($relatedKey)
            ->map(fn ($id) => (string) $id)
            ->all();

        $rejected = array_diff($ids, $attached, $candidates);

        // Compared as strings, returned as the client sent them (an int stays an int).
        return collect($sent)
            ->unique(fn ($id) => (string) $id)
            ->filter(fn ($id) => in_array((string) $id, $rejected, true))
            ->values()
            ->all();
    }

    /**
     * Sync the relationship after the model is saved.
     *
     * @param Request $request
     * @param Model $model
     * @return void
     */
    public function afterSave(Request $request, Model $model): void
    {
        $relationName = $this->getRelation();
        $key = $this->key();

        if (!$request->has($key)) {
            return;
        }

        $values = $request->input($key, []);

        if (!is_array($values)) {
            $values = [];
        }

        // Only options of the field (or already attached): an unknown id was a foreign key 500,
        // and one the related resource does not offer was attached anyway. Runs inside the
        // persist transaction, so the record is not saved either.
        $ids = array_map(fn ($item) => is_array($item) ? ($item['id'] ?? null) : $item, $values);
        if (!empty($this->rejectedIds($request, $model, $ids))) {
            throw ValidationException::withMessages([
                $key => [trans('validation.exists', ['attribute' => $key])],
            ]);
        }

        // Links the scopes hide are not in the form: kept, untouched (an empty pivot updates nothing)
        $hidden = $this->hiddenAttachedIds($model);

        // Check if values include pivot data
        if ($this->hasPivotData($values)) {
            // Sync with pivot data
            $syncData = $this->prepareSyncWithPivot($values);
            foreach ($hidden as $id) {
                $syncData[$id] ??= [];
            }
            $model->{$relationName}()->sync($syncData);
        } else {
            // Simple sync without pivot data
            $model->{$relationName}()->sync(array_merge($values, $hidden));
        }
    }

    /**
     * Check if the values array includes pivot data.
     */
    protected function hasPivotData(array $values): bool
    {
        if (empty($values)) {
            return false;
        }

        $firstValue = reset($values);
        return is_array($firstValue) && isset($firstValue['id']);
    }

    /**
     * Prepare sync data with pivot attributes.
     */
    protected function prepareSyncWithPivot(array $values): array
    {
        $syncData = [];

        foreach ($values as $item) {
            if (is_array($item) && isset($item['id'])) {
                $id = $item['id'];
                unset($item['id']);
                $syncData[$id] = $item; // Remaining data is pivot attributes
            } elseif (is_numeric($item) || is_string($item)) {
                $syncData[$item] = [];
            }
        }

        return $syncData;
    }

    /**
     * Get the relation type.
     *
     * @return string
     */
    public function relationType(): string
    {
        return 'belongsToMany';
    }

    /**
     * Get the pivot columns configured for this field.
     * Used by ManagesRelationLoading to apply withPivot() in eager loading.
     *
     * @return array
     */
    public function getPivotColumns(): array
    {
        $columns = $this->pivotColumns;

        // Include timestamps if enabled
        if ($this->withTimestamps) {
            if (!in_array('created_at', $columns)) {
                $columns[] = 'created_at';
            }
            if (!in_array('updated_at', $columns)) {
                $columns[] = 'updated_at';
            }
        }

        return $columns;
    }

    /**
     * Check if this field has pivot columns configured.
     *
     * @return bool
     */
    public function hasPivotColumns(): bool
    {
        return $this->withPivot || $this->withTimestamps || !empty($this->pivotColumns);
    }
}
