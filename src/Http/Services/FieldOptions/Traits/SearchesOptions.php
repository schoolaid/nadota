<?php

namespace SchoolAid\Nadota\Http\Services\FieldOptions\Traits;

use SchoolAid\Nadota\Http\Helpers\Helpers;
use Illuminate\Database\Eloquent\Builder;
use SchoolAid\Nadota\Http\Services\FieldOptions\OptionsColumnGuard;
use SchoolAid\Nadota\Contracts\ResourceInterface;
use SchoolAid\Nadota\Http\Services\FieldOptions\OptionsConfig;

trait SearchesOptions
{
    /**
     * Apply search query to the builder.
     *
     * @param Builder $query
     * @param string $search
     * @param ResourceInterface|null $resourceInstance
     * @return Builder
     */
    protected function applySearch(Builder $query, string $search, ?ResourceInterface $resourceInstance = null): Builder
    {
        if (empty($search)) {
            return $query;
        }

        return $query->where(function ($q) use ($search, $resourceInstance) {
            if ($resourceInstance) {
                $this->applyResourceSearch($q, $search, $resourceInstance);
            } else {
                $this->applyFallbackSearch($q, $search);
            }
        });
    }

    /**
     * Apply search using resource's searchable configuration.
     *
     * @param Builder $query
     * @param string $search
     * @param ResourceInterface $resourceInstance
     * @return void
     */
    protected function applyResourceSearch(Builder $query, string $search, ResourceInterface $resourceInstance): void
    {
        // Nothing declared searchable: the same fallback as the options services
        if (empty($resourceInstance->getSearchableAttributes())
            && empty($resourceInstance->getSearchableRelations())
            && !method_exists($resourceInstance, 'applySearch')) {
            $this->applyFallbackSearch($query, $search);
            return;
        }

        // Search in searchable attributes
        $searchableAttributes = $resourceInstance->getSearchableAttributes();
        foreach ($searchableAttributes as $attribute) {
            $query->orWhere($attribute, 'like', '%' . $search . '%');
        }

        // Search in searchable relations
        $searchableRelations = $resourceInstance->getSearchableRelations();
        foreach ($searchableRelations as $relationPath) {
            $this->applyRelationSearch($query, $search, $relationPath);
        }

        // Allow resource to add custom search logic
        if (method_exists($resourceInstance, 'applySearch')) {
            $resourceInstance->applySearch($query, $search);
        }
    }

    /**
     * Apply search on a relation path.
     *
     * @param Builder $query
     * @param string $search
     * @param string $relationPath
     * @return void
     */
    protected function applyRelationSearch(Builder $query, string $search, string $relationPath): void
    {
        $parts = explode('.', $relationPath);

        if (count($parts) === 2) {
            $relation = $parts[0];
            $attribute = $parts[1];

            $query->orWhereHas($relation, function ($relationQuery) use ($attribute, $search) {
                $relationQuery->where($attribute, 'like', '%' . $search . '%');
            });
        } elseif (count($parts) > 2) {
            $nestedPath = implode('.', array_slice($parts, 0, -1));
            $attribute = end($parts);

            $query->orWhereHas($nestedPath, function ($relationQuery) use ($attribute, $search) {
                $relationQuery->where($attribute, 'like', '%' . $search . '%');
            });
        }
    }

    /**
     * Apply fallback search on common attributes.
     *
     * @param Builder $query
     * @param string $search
     * @return void
     */
    protected function applyFallbackSearch(Builder $query, string $search): void
    {
        // Only the fallback attributes the table has: "unknown column" on MySQL/PostgreSQL otherwise
        foreach (OptionsColumnGuard::searchFallback($query) as $attribute) {
            $query->orWhere($attribute, 'like', '%' . $search . '%');
        }
    }

    /**
     * Apply exclude filter to query.
     *
     * @param Builder $query
     * @param array $excludeIds
     * @param string $keyAttribute
     * @return Builder
     */
    protected function applyExclude(Builder $query, array $excludeIds, string $keyAttribute = 'id'): Builder
    {
        if (!empty($excludeIds)) {
            $query->whereNotIn($keyAttribute, $excludeIds);
        }

        return $query;
    }

    /**
     * Apply ordering to query.
     *
     * @param Builder $query
     * @param string|null $orderBy
     * @param string $direction
     * @return Builder
     */
    protected function applyOrdering(Builder $query, ?string $orderBy = null, string $direction = 'asc'): Builder
    {
        if ($orderBy && OptionsColumnGuard::isSortable($query, $orderBy)) {
            $query->orderBy($orderBy, Helpers::sortDirection($direction, OptionsConfig::DEFAULT_ORDER_DIRECTION));
        }

        return $query;
    }

    /**
     * Apply custom filters to the query.
     *
     * @param Builder $query
     * @param array $filters
     * @param ResourceInterface|null $resourceInstance
     * @return Builder
     */
    protected function applyFilters(Builder $query, array $filters, ?ResourceInterface $resourceInstance = null): Builder
    {
        if (empty($filters)) {
            return $query;
        }

        // Only columns the target resource allows (or, by default, the ones its model does not hide)
        $allowedFilters = OptionsColumnGuard::filterable($query, $resourceInstance);

        $supportedOperators = ['=', '!=', '<>', '>', '<', '>=', '<=', 'like'];

        foreach ($filters as $field => $value) {
            if (!array_key_exists($field, $allowedFilters)) {
                continue;
            }

            // Handle null values
            if ($value === null || $value === 'null') {
                $query->whereNull($field);
                continue;
            }

            // Handle operator format: { value: ..., operator: "like" }
            if (is_array($value) && array_key_exists('value', $value) && isset($value['operator'])) {
                $operator = strtolower($value['operator']);
                $filterValue = $value['value'];

                if (!in_array($operator, $supportedOperators)) {
                    continue;
                }

                if ($filterValue === null || $filterValue === 'null') {
                    $operator === '!=' || $operator === '<>'
                        ? $query->whereNotNull($field)
                        : $query->whereNull($field);
                    continue;
                }

                if ($operator === 'like') {
                    $filterValue = str_contains($filterValue, '%') ? $filterValue : '%' . $filterValue . '%';
                }

                $query->where($field, $operator, $filterValue);
                continue;
            }

            // Handle array values (whereIn)
            if (is_array($value)) {
                $query->whereIn($field, $value);
                continue;
            }

            // Keys match exactly: a LIKE on id 5 also hit 15 and 51 (and the frontend resolves the
            // label of a saved BelongsTo with filters[id]=<id>)
            if ($this->isKeyColumn($query, $field)) {
                $query->where($field, $value);

                // Por la clave del modelo el front busca la etiqueta del valor guardado: si ese
                // registro está soft-deleted también tiene que venir (BelongsTo-6), o el edit lo
                // muestra vacío. La búsqueda normal sigue sin los borrados.
                if ($this->isPrimaryKeyColumn($query, $field) && method_exists($query->getModel(), 'bootSoftDeletes')) {
                    $query->withTrashed();
                }
                continue;
            }

            // Handle standard search with like
            $query->where($field, 'like', '%' . $value . '%');
        }

        return $query;
    }

    /**
     * Whether a filter column is the model key or a foreign key (`*_id`), which compare exactly.
     *
     * @param Builder $query
     * @param string $field
     * @return bool
     */
    protected function isKeyColumn(Builder $query, string $field): bool
    {
        $column = str_contains($field, '.') ? substr($field, strrpos($field, '.') + 1) : $field;

        return $column === $query->getModel()->getKeyName() || str_ends_with($column, '_id');
    }

    /**
     * Whether a filter column is the model's primary key.
     *
     * @param Builder $query
     * @param string $field
     * @return bool
     */
    protected function isPrimaryKeyColumn(Builder $query, string $field): bool
    {
        $column = str_contains($field, '.') ? substr($field, strrpos($field, '.') + 1) : $field;

        return $column === $query->getModel()->getKeyName();
    }

    /**
     * Format results as options array.
     *
     * @param \Illuminate\Support\Collection $results
     * @param string $keyAttribute
     * @param callable|null $labelResolver
     * @return array
     */
    protected function formatAsOptions($results, string $keyAttribute, ?callable $labelResolver = null): array
    {
        return $results->map(function ($item) use ($keyAttribute, $labelResolver) {
            $label = $labelResolver ? $labelResolver($item) : $this->resolveDefaultLabel($item);

            return [
                'value' => $item->{$keyAttribute},
                'label' => $label,
            ];
        })->toArray();
    }

    /**
     * Resolve default label from common attributes.
     *
     * @param mixed $item
     * @return mixed
     */
    protected function resolveDefaultLabel($item): mixed
    {
        foreach (OptionsConfig::FALLBACK_LABEL_ATTRIBUTES as $attr) {
            if (isset($item->{$attr}) && $item->{$attr} !== null) {
                return $item->{$attr};
            }
        }

        return $item->getKey();
    }

    /**
     * Get common parameters from request/params.
     *
     * @param \SchoolAid\Nadota\Http\Requests\NadotaRequest $request
     * @param array $params
     * @return array
     */
    protected function getCommonParams($request, array $params = []): array
    {
        // 1..MAX_LIMIT: a missing, empty, non-numeric or non-positive limit is the default
        $limit = Helpers::pageSize(
            $params['limit'] ?? $request->get('limit'),
            OptionsConfig::DEFAULT_LIMIT,
            OptionsConfig::MAX_LIMIT
        );

        return [
            'search' => $params['search'] ?? $request->get('search', ''),
            'limit' => $limit,
            'exclude' => $params['exclude'] ?? $request->get('exclude', []),
            'orderBy' => $params['orderBy'] ?? $request->get('orderBy'),
            'orderDirection' => Helpers::sortDirection(
                $params['orderDirection'] ?? $request->get('orderDirection'),
                OptionsConfig::DEFAULT_ORDER_DIRECTION
            ),
            'filters' => $params['filters'] ?? $request->get('filters', []),
            'scope' => $params['scope'] ?? $request->get('scope', []),
        ];
    }

    /**
     * Apply resource's optionsQuery customization to the query.
     *
     * @param Builder $query
     * @param ResourceInterface|null $resourceInstance
     * @param \SchoolAid\Nadota\Http\Requests\NadotaRequest $request
     * @param array $params
     * @return Builder
     */
    protected function applyResourceOptionsQuery(
        Builder $query,
        ?ResourceInterface $resourceInstance,
        $request,
        array $params = []
    ): Builder {
        if ($resourceInstance && method_exists($resourceInstance, 'optionsQuery')) {
            return $resourceInstance->optionsQuery($query, $request, $params);
        }

        return $query;
    }
}
