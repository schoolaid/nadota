<?php

namespace SchoolAid\Nadota\Http\Services\Pipes;

use Closure;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use SchoolAid\Nadota\Http\DataTransferObjects\IndexRequestDTO;

class BuildQueryPipe
{
    public function handle(IndexRequestDTO $data, Closure $next)
    {
        $data->prepareQuery();
        $this->addTrashedCondition(
                $data->query,
                $data->request->get('withTrashed'),
                $data->resource->getUseSoftDeletes()
        );

        // Get fields filtered for index context (plus the exported ones on an export)
        $fields = $data->getQueryFields()
            ->filter(fn($field) => $field->isAppliedInIndexQuery());


        // Apply optimized column selection
        $this->applyColumnSelection($data, $fields);

        // Apply optimized eager loading
        $this->applyEagerLoading($data, $fields);

        // Apply withCount for Count fields
        $this->applyWithCount($data, $fields);

        // Apply withExists for Exists fields
        $this->applyWithExists($data, $fields);

        return $next($data);
    }

    /**
     * Apply optimized column selection to the query
     */
    protected function applyColumnSelection(IndexRequestDTO $data, Collection $fields): void
    {
        $columns = $data->resource->getSelectColumns($data->request, $fields);

        // Ensure the soft delete column is selected so the resulting models
        // expose deleted_at (used for the deletedAt payload and restore permission).
        if ($data->resource->getUseSoftDeletes()) {
            $deletedAtColumn = $data->modelInstance->getDeletedAtColumn();

            if (!in_array('*', $columns, true) && !in_array($deletedAtColumn, $columns, true)) {
                $columns[] = $deletedAtColumn;
            }
        }

        $data->query->select($columns);
    }

    /**
     * Apply optimized eager loading with column constraints
     */
    protected function applyEagerLoading(IndexRequestDTO $data, Collection $fields): void
    {
        $eagerLoadRelations = $data->resource->getEagerLoadRelations($data->request, $fields);
        $resourceWith = $data->resource->getWithOnIndex();

        // Merge resource-configured relations (without constraints) with field relations (with constraints)
        $allRelations = array_merge(
            array_fill_keys($resourceWith, fn($query) => $query),
            $eagerLoadRelations
        );

        if (!empty($allRelations)) {
            $data->query->with($allRelations);
        }
    }

    /**
     * Apply withCount for Count fields
     */
    protected function applyWithCount(IndexRequestDTO $data, Collection $fields): void
    {
        if (!method_exists($data->resource, 'getWithCountRelations')) {
            return;
        }

        $withCountRelations = $data->resource->getWithCountRelations($data->request, $fields);

        if (!empty($withCountRelations)) {
            $data->query->withCount($withCountRelations);
        }
    }

    /**
     * Apply withExists for Exists fields
     */
    protected function applyWithExists(IndexRequestDTO $data, Collection $fields): void
    {
        if (!method_exists($data->resource, 'getWithExistsRelations')) {
            return;
        }

        $withExistsRelations = $data->resource->getWithExistsRelations($data->request, $fields);

        if (!empty($withExistsRelations)) {
            $data->query->withExists($withExistsRelations);
        }
    }

    /**
     * Handle soft delete conditions for the query
     *
     * @param Builder $query
     * @param mixed $trashedParam Can be: 'with' (all), 'only' (only trashed), null/false (not trashed)
     * @param bool $usesSoftDeletes
     * @return Builder
     */
    protected function addTrashedCondition(Builder $query, mixed $trashedParam, bool $usesSoftDeletes): Builder
    {
        if (!$usesSoftDeletes) {
            return $query;
        }

        // Convert to string if numeric
        $trashedParam = is_numeric($trashedParam) ? (string) $trashedParam : $trashedParam;

        // Handle different parameter values
        switch ($trashedParam) {
            case 'with':
            case 'all':
            case '2':
                case 'true':
                // Show all records (including soft deleted)
                $query->withTrashed();
                break;
            
            case 'only':
            case 'deleted':
            case '1':
                // Show only soft deleted records
                $query->onlyTrashed();
                break;
            
            case 'without':
            case 'active':
            case '0':
            case null:
            case false:
            case '':
            default:
                // Show only non-deleted records (default behavior)
                // No action needed as this is the default
                break;
        }

        return $query;
    }
}
