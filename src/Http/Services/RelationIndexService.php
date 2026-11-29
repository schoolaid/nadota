<?php

namespace SchoolAid\Nadota\Http\Services;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use SchoolAid\Nadota\Contracts\ResourceInterface;
use SchoolAid\Nadota\Http\Criteria\FilterCriteria;
use SchoolAid\Nadota\Http\Fields\Field;
use SchoolAid\Nadota\Http\Fields\Relations\BelongsToMany;
use SchoolAid\Nadota\Http\Fields\Relations\HasMany;
use SchoolAid\Nadota\Http\Fields\Relations\HasManyThrough;
use SchoolAid\Nadota\Http\Fields\Relations\MorphMany;
use SchoolAid\Nadota\Http\Fields\Relations\MorphToMany;
use SchoolAid\Nadota\Http\Fields\Relations\MorphedByMany;
use SchoolAid\Nadota\Http\Helpers\Helpers;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;
use SchoolAid\Nadota\Http\Resources\RelationResource;

class RelationIndexService
{
    /**
     * Largest per_page the endpoint serves (the options endpoints cap at 100 too).
     */
    public const MAX_PER_PAGE = 100;

    /**
     * Multi-record relation types that support pagination.
     */
    protected array $multiRelationTypes = [
        HasMany::class,
        BelongsToMany::class,
        MorphMany::class,
        MorphToMany::class,
        MorphedByMany::class,
        HasManyThrough::class,
    ];

    /**
     * Handle paginated relation request.
     */
    public function handle(NadotaRequest $request, string $modelId, string $fieldKey): JsonResponse
    {
        $resource = $request->getResource();

        // The parent goes through getQuery() and the view ability, like the show page that embeds this relation
        $parentModel = $resource->getQuery($request)->findOrFail($modelId);
        $request->authorized('view', $parentModel);

        // Only a field the parent's detail or edit view shows can be served
        $field = $this->findRelationField($resource, $request, $fieldKey, $parentModel);

        if (!$field) {
            return response()->json(['error' => 'Field not found', 'field' => $fieldKey], 404);
        }

        if (!$this->isMultiRelation($field)) {
            return response()->json(['error' => 'Field is not a multi-record relation'], 422);
        }

        $relationName = $field->getRelation();

        if (!method_exists($parentModel, $relationName)) {
            return response()->json(['error' => 'Relation method not found on model'], 404);
        }

        // Build and execute query
        $query = $parentModel->{$relationName}();

        // Resolve related resource if available
        $relatedResource = null;
        if ($field->getResource()) {
            $relatedResource = new ($field->getResource());
        }

        // Apply query modifications
        $query = $this->buildQuery($request, $query, $field, $relatedResource);
        $query = $this->applySearch($request, $query, $field, $relatedResource);
        $query = $this->applyFilters($request, $query, $field, $relatedResource);
        $query = $this->applySorting($request, $query, $field, $relatedResource);

        // Paginate and format response
        return $this->paginateAndFormat($request, $query, $field, $relatedResource, $resource);
    }

    /**
     * Find a relation field by key.
     */
    protected function findRelationField(ResourceInterface $resource, NadotaRequest $request, string $fieldKey, $parentModel = null): ?Field
    {
        $fields = $resource->fieldsForShow($request, 'show', $parentModel)
            ->merge($resource->fieldsForShow($request, 'update', $parentModel));

        // Try to find by key
        $field = $fields->first(fn($f) => $f->key() === $fieldKey);

        if ($field) {
            return $field;
        }

        // Try to find by relation name
        return $fields->first(fn($f) => $f->isRelationship() && $f->getRelation() === $fieldKey);
    }

    /**
     * Check if field is a multi-record relation.
     */
    protected function isMultiRelation(Field $field): bool
    {
        foreach ($this->multiRelationTypes as $type) {
            if ($field instanceof $type) {
                return true;
            }
        }
        return false;
    }

    /**
     * Build the base query with column selection and pivot data.
     */
    protected function buildQuery(NadotaRequest $request, $query, Field $field, ?ResourceInterface $resource)
    {
        // Apply column selection from related resource
        if ($resource) {
            $columns = $resource->getSelectColumns($request);
            if (!empty($columns)) {
                // Ensure primary key is included
                $relatedModel = $query->getRelated();
                $primaryKey = $relatedModel->getKeyName();
                if (!in_array($primaryKey, $columns)) {
                    array_unshift($columns, $primaryKey);
                }

                // Qualify columns with table name to avoid ambiguity with pivot table columns
                $qualifiedColumns = $this->qualifyColumnsWithTable($query, $columns);
                $query->select($qualifiedColumns);
            }
        }

        // Apply pivot columns for many-to-many relations
        if (method_exists($field, 'hasPivotColumns') && $field->hasPivotColumns()) {
            $query->withPivot($field->getPivotColumns());
        }

        return $query;
    }

    /**
     * Qualify column names with the related table name.
     * This prevents ambiguity when pivot tables have columns with the same name.
     *
     * @param mixed $query The relation query
     * @param array $columns Column names to qualify
     * @return array Qualified column names
     */
    protected function qualifyColumnsWithTable($query, array $columns): array
    {
        $table = $query->getRelated()->getTable();

        return array_map(function ($column) use ($table) {
            // Skip if already qualified (contains a dot)
            if (str_contains($column, '.')) {
                return $column;
            }

            return "{$table}.{$column}";
        }, $columns);
    }

    /**
     * Apply search filters to the query.
     */
    protected function applySearch(NadotaRequest $request, $query, Field $field, ?ResourceInterface $resource)
    {
        $search = $request->get('search');

        if (!$search) {
            return $query;
        }

        $searchableAttributes = [];

        // Get searchable attributes from related resource using the getter method
        if ($resource && method_exists($resource, 'getSearchableAttributes')) {
            $searchableAttributes = $resource->getSearchableAttributes();
        }

        if (empty($searchableAttributes)) {
            return $query;
        }

        // Get the related table name for qualifying columns
        $table = $query->getRelated()->getTable();

        $query->where(function ($q) use ($searchableAttributes, $search, $table) {
            foreach ($searchableAttributes as $attr) {
                // Qualify column with table name to avoid ambiguity
                $qualifiedAttr = str_contains($attr, '.') ? $attr : "{$table}.{$attr}";
                $q->orWhere($qualifiedAttr, 'like', "%{$search}%");
            }
        });

        return $query;
    }

    /**
     * Apply filters to the query.
     *
     * This method collects filters from the related resource's filterable fields
     * and applies them to the relation query based on the filters[] query parameters.
     *
     * @param NadotaRequest $request
     * @param mixed $query The relation query
     * @param Field $field The relation field
     * @param ResourceInterface|null $resource The related resource
     * @return mixed The query with filters applied
     */
    protected function applyFilters(NadotaRequest $request, $query, Field $field, ?ResourceInterface $resource)
    {
        if (!$resource) {
            return $query;
        }

        // Get filterable fields from the related resource
        $filterableFields = collect($resource->fieldsForIndex($request))
            ->filter(fn($field) => $field->isFilterable());

        // Collect all Filter objects from filterable fields
        $filters = $filterableFields->flatMap(fn($field) => $field->filters())->all();

        // Also include filters defined directly on the resource
        $resourceFilters = $resource->filters($request);
        if (!empty($resourceFilters)) {
            $filters = array_merge($filters, $resourceFilters);
        }

        // Get filter values from request
        $requestFilters = $request->get('filters', []);

        if (empty($requestFilters) || empty($filters)) {
            return $query;
        }

        // Apply filters using FilterCriteria
        (new FilterCriteria($requestFilters))->apply($request, $query, $filters);

        return $query;
    }

    /**
     * Apply sorting to the query.
     *
     * A request sort_field is honoured only when it names a sortable field of the related
     * resource (or of the relation's own fields()), like the index; otherwise the field's
     * orderBy() applies. The direction falls back to orderBy()'s (default sort) or desc,
     * and the column is qualified with the related table (pivot relations share columns).
     */
    protected function applySorting(NadotaRequest $request, $query, Field $field, ?ResourceInterface $resource = null)
    {
        $requestedDirection = $request->get('sort_direction');
        $sortColumn = $this->requestedSortColumn($request, $field, $resource);
        $defaultDirection = 'desc';

        if ($sortColumn === null && method_exists($field, 'getOrderBy')) {
            $sortColumn = $field->getOrderBy();

            if (method_exists($field, 'getOrderDirection')) {
                $defaultDirection = Helpers::sortDirection($field->getOrderDirection());
            }
        }

        if ($sortColumn) {
            $column = str_contains($sortColumn, '.') ? $sortColumn : $query->getRelated()->qualifyColumn($sortColumn);
            $query->orderBy($column, Helpers::sortDirection($requestedDirection, $defaultDirection));
        }

        return $query;
    }

    /**
     * The column of the sortable field the request's sort_field names, or null.
     */
    protected function requestedSortColumn(NadotaRequest $request, Field $field, ?ResourceInterface $resource): ?string
    {
        $sortField = $request->get('sort_field');

        if (!is_string($sortField) || $sortField === '') {
            return null;
        }

        $candidates = collect(method_exists($field, 'getCustomFields') ? ($field->getCustomFields() ?? []) : []);

        if ($resource) {
            $candidates = $candidates->merge($resource->fieldsForIndex($request));
        }

        $match = $candidates->first(fn ($candidate) => $candidate instanceof Field
            && $candidate->key() === $sortField
            && $candidate->isSortable()
            && !$candidate->isRelationship());

        return $match?->getAttribute();
    }

    /**
     * Paginate results and format the response.
     */
    protected function paginateAndFormat(
        NadotaRequest $request,
        $query,
        Field $field,
        ?ResourceInterface $relatedResource,
        ResourceInterface $parentResource
    ): JsonResponse {
        $perPage = Helpers::pageSize($request->get('per_page'), 15, static::MAX_PER_PAGE);
        $paginated = $query->paginate($perPage);

        // Format items
        $items = $this->formatItems($paginated->items(), $field, $relatedResource, $request);

        // Get available filters from related resource
        $filters = $this->getAvailableFilters($request, $field, $relatedResource);

        // Get available actions from related resource
        $actions = $this->getAvailableActions($request, $relatedResource);

        // Build response
        return response()->json([
            'data' => $items,
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
                'from' => $paginated->firstItem(),
                'to' => $paginated->lastItem(),
                'resource' => $relatedResource ? $relatedResource::getKey() : null,
                'relation_type' => method_exists($field, 'relationType') ? $field->relationType() : null,
                'has_pivot' => method_exists($field, 'hasPivotColumns') ? $field->hasPivotColumns() : false,
                'filters' => $filters,
                'actions' => $actions,
            ],
            'links' => [
                'first' => $paginated->url(1),
                'last' => $paginated->url($paginated->lastPage()),
                'prev' => $paginated->previousPageUrl(),
                'next' => $paginated->nextPageUrl(),
            ],
        ]);
    }

    /**
     * Get available actions from the related resource.
     *
     * @param NadotaRequest $request
     * @param ResourceInterface|null $resource
     * @return array
     */
    protected function getAvailableActions(NadotaRequest $request, ?ResourceInterface $resource): array
    {
        if (!$resource) {
            return [];
        }

        // Create a request with the related resource for proper action serialization
        $relatedRequest = $this->createRelatedResourceRequest($request, $resource);

        return collect($resource->actions($relatedRequest))
            ->filter(fn($action) => $action->showOnIndex())
            ->map(fn($action) => $action->toArray($relatedRequest))
            ->values()
            ->toArray();
    }

    /**
     * Get available filters from the related resource.
     *
     * @param NadotaRequest $request
     * @param Field $field
     * @param ResourceInterface|null $resource
     * @return array
     */
    protected function getAvailableFilters(NadotaRequest $request, Field $field, ?ResourceInterface $resource): array
    {
        if (!$resource) {
            return [];
        }

        // Create a temporary request with the related resource for filter serialization
        // This ensures that filter endpoints are built using the correct resource key
        $relatedRequest = $this->createRelatedResourceRequest($request, $resource);

        $filters = [];

        // Get filterable fields from the related resource
        $filterableFields = collect($resource->fieldsForIndex($relatedRequest))
            ->filter(fn($field) => $field->isFilterable());

        // Collect Filter objects from filterable fields and format them
        $fieldFilters = $filterableFields
            ->flatMap(fn($field) => $field->filters())
            ->map(fn($filter) => $filter->toArray($relatedRequest))
            ->toArray();

        // Get filters defined directly on the resource
        $resourceFilters = collect($resource->filters($relatedRequest))
            ->map(fn($filter) => $filter->toArray($relatedRequest))
            ->toArray();

        // Merge both sources
        $filters = array_merge($fieldFilters, $resourceFilters);

        return $filters;
    }

    /**
     * Create a request instance with the related resource set.
     * This is needed for proper filter serialization in relation contexts.
     *
     * @param NadotaRequest $request
     * @param ResourceInterface $resource
     * @return NadotaRequest
     */
    protected function createRelatedResourceRequest(NadotaRequest $request, ResourceInterface $resource): NadotaRequest
    {
        // Clone the request to avoid modifying the original
        $relatedRequest = clone $request;

        // Set the related resource on the cloned request
        $relatedRequest->setResource($resource);

        return $relatedRequest;
    }

    /**
     * Format items using RelationResource or basic formatting.
     */
    protected function formatItems(array $items, Field $field, ?ResourceInterface $resource, NadotaRequest $request): array
    {
        if (!$resource) {
            return $this->formatBasicItems($items, $field);
        }

        // Use custom fields if defined on the field, otherwise use resource's index fields
        $customFields = method_exists($field, 'getCustomFields') ? $field->getCustomFields() : null;
        $fields = $customFields !== null
            ? collect($customFields)
            : collect($resource->fieldsForIndex($request));

        // Get except field keys
        $exceptFieldKeys = method_exists($field, 'getExceptFieldKeys') ? $field->getExceptFieldKeys() : null;

        $relationResource = RelationResource::make($fields, $resource, $exceptFieldKeys)
            ->withLabelResolver(fn($item, $res) => $this->resolveLabel($item, $field, $res));

        // Check if fields should be included in the response
        $shouldIncludeFields = method_exists($field, 'shouldIncludeFields') ? $field->shouldIncludeFields() : false;
        if (!$shouldIncludeFields) {
            $relationResource->withoutFields();
        }

        // Add pivot columns if applicable
        if (method_exists($field, 'hasPivotColumns') && $field->hasPivotColumns()) {
            $relationResource->withPivotColumns($field->getPivotColumns());
        }

        // Propagate withoutId setting
        if (method_exists($field, 'shouldIncludeId') && !$field->shouldIncludeId()) {
            $relationResource->withoutId();
        }

        return collect($items)->map(fn($item) => $relationResource->formatItem($item, $request))->toArray();
    }

    /**
     * Format items without a resource (basic formatting).
     */
    protected function formatBasicItems(array $items, Field $field): array
    {
        $includeId = !method_exists($field, 'shouldIncludeId') || $field->shouldIncludeId();

        return collect($items)->map(function ($item) use ($field, $includeId) {
            $data = [
                'label' => $this->resolveLabel($item, $field, null),
                'deletedAt' => $item->deleted_at ?? null,
            ];

            // Only include 'id' if enabled
            if ($includeId) {
                $data = ['id' => $item->getKey()] + $data;
            }

            // Include pivot data if available
            if (method_exists($field, 'hasPivotColumns') && $field->hasPivotColumns() && isset($item->pivot)) {
                $pivotData = [];
                foreach ($field->getPivotColumns() as $column) {
                    $pivotData[$column] = $item->pivot->{$column} ?? null;
                }
                $data['pivot'] = $pivotData;
            }

            return $data;
        })->toArray();
    }

    /**
     * Resolve display label for an item.
     */
    protected function resolveLabel(Model $item, Field $field, ?ResourceInterface $resource): mixed
    {
        // Priority 1: Field's display callback
        if (method_exists($field, 'hasDisplayCallback') && $field->hasDisplayCallback()) {
            return $field->resolveDisplay($item);
        }

        // Priority 2: Field's display attribute
        if (method_exists($field, 'getAttributeForDisplay')) {
            $displayAttr = $field->getAttributeForDisplay();
            if ($displayAttr && isset($item->{$displayAttr})) {
                return $item->{$displayAttr};
            }
        }

        // Priority 3: Resource's displayLabel method
        if ($resource && method_exists($resource, 'displayLabel')) {
            return $resource->displayLabel($item);
        }

        // Priority 4: Try common attributes
        $commonAttributes = ['name', 'title', 'label', 'display_name'];
        foreach ($commonAttributes as $attr) {
            if (isset($item->{$attr})) {
                return $item->{$attr};
            }
        }

        // Fallback: primary key
        return $item->getKey();
    }
}
