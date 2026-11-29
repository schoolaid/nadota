<?php

namespace SchoolAid\Nadota\Http\Fields\Traits;

use Illuminate\Support\Collection;
use SchoolAid\Nadota\Http\Fields\Count;
use SchoolAid\Nadota\Http\Fields\Exists;
use SchoolAid\Nadota\Http\Fields\Relations\BelongsTo;

trait ManagesRelationLoading
{
    /**
     * Get relations with constraints for eager loading (with).
     *
     * @param mixed $request
     * @param Collection|null $fields Optional pre-filtered fields collection
     * @return array
     */
    public function getEagerLoadRelations($request, ?Collection $fields = null): array
    {
        $fields = $fields ?? $this->flattenFields($request)
            ->filter(fn($field) => $field->isAppliedInShowQuery());

        // Always filter out paginated fields - they should be loaded via pagination endpoint
        $fields = $fields->filter(fn($field) => !$this->isFieldPaginated($field));

        // Get direct relation fields
        $relations = $fields
            ->filter(fn($field) => $field->isRelationship())
            ->mapWithKeys(function ($field) use ($request) {
                return $this->buildRelationConstraint($field, $request);
            })
            ->toArray();

        // Also include nested relation fields from DynamicFields
        $nestedRelations = $fields
            ->filter(fn($field) => method_exists($field, 'getNestedRelationFields'))
            ->flatMap(fn($field) => $field->getNestedRelationFields())
            ->filter(fn($field) => !$this->isFieldPaginated($field))
            ->mapWithKeys(function ($field) use ($request) {
                return $this->buildRelationConstraint($field, $request);
            })
            ->toArray();

        // Include required relations from DynamicFields (e.g., typeField relation)
        $dynamicFieldRelations = $fields
            ->filter(fn($field) => method_exists($field, 'getRequiredRelations'))
            ->flatMap(fn($field) => $field->getRequiredRelations())
            ->unique()
            ->mapWithKeys(fn($relation) => [$relation => fn($q) => $q])
            ->toArray();

        return array_merge($relations, $nestedRelations, $dynamicFieldRelations);
    }

    /**
     * Check if a field is configured for pagination.
     * Paginated fields should not be eager loaded as they will be fetched via the pagination endpoint.
     *
     * @param mixed $field
     * @return bool
     */
    protected function isFieldPaginated($field): bool
    {
        return method_exists($field, 'isPaginated') && $field->isPaginated();
    }

    /**
     * Build constraint for a single relation field.
     * Each field defines its columns via getRelatedColumns().
     * For pivot relations (BelongsToMany, MorphToMany, MorphedByMany), also applies withPivot().
     */
    protected function buildRelationConstraint($field, $request): array
    {
        $relationName = $field->getRelation();
        $columns = $field->getRelatedColumns($request);
        $pivotColumns = $this->getPivotColumnsFromField($field);

        if ($columns !== null) {
            return [$relationName => function ($query) use ($field, $columns, $pivotColumns) {
                // BelongsTo hacia un modelo con SoftDeletes: también el registro borrado, con su
                // deleted_at (el valor lo expone como deletedAt). Ver BelongsTo::loadsTrashed.
                if (BelongsTo::loadsTrashed($query)) {
                    $query->withTrashed();
                    $columns[] = $query->getRelated()->getDeletedAtColumn();
                }

                // Qualify columns with table name to avoid ambiguity with pivot table columns
                $qualifiedColumns = $this->qualifyColumnsWithTable($query, array_values(array_unique($columns)));
                $query->select($qualifiedColumns);

                // Apply pivot columns if the relation supports it
                if (!empty($pivotColumns)) {
                    $query->withPivot($pivotColumns);
                }

                $this->applyInlineConstraintsFromField($field, $query);
            }];
        }

        // null means select all columns, but still apply pivot if needed
        return [$relationName => function ($query) use ($field, $pivotColumns) {
            if (BelongsTo::loadsTrashed($query)) {
                $query->withTrashed();
            }

            if (!empty($pivotColumns)) {
                $query->withPivot($pivotColumns);
            }

            $this->applyInlineConstraintsFromField($field, $query);
        }];
    }

    /**
     * Apply a to-many field's limit()/orderBy() to its eager-load query.
     */
    protected function applyInlineConstraintsFromField($field, $query): void
    {
        if (method_exists($field, 'applyInlineConstraints')) {
            $field->applyInlineConstraints($query);
        }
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
     * Get pivot columns from a field if it supports them.
     * Only BelongsToMany, MorphToMany, and MorphedByMany support pivot columns.
     *
     * @param mixed $field
     * @return array
     */
    protected function getPivotColumnsFromField($field): array
    {
        if (method_exists($field, 'hasPivotColumns') && $field->hasPivotColumns()) {
            return $field->getPivotColumns();
        }

        return [];
    }

    /**
     * Get relations to count via withCount.
     *
     * @param mixed $request
     * @param Collection|null $fields Optional pre-filtered fields collection
     * @return array Array of relation names or relation => constraint pairs
     */
    public function getWithCountRelations($request, ?Collection $fields = null): array
    {
        $fields = $fields ?? $this->flattenFields($request)
            ->filter(fn($field) => $field->isAppliedInShowQuery());

        return $this->toAggregateRelations(
            $fields
                ->filter(fn($field) => $field instanceof Count && $field->requiresWithCount())
                ->map(fn (Count $field) => [$field->getCountRelation(), $field->getCountConstraint()])
        );
    }

    /**
     * Get relations to check existence via withExists.
     *
     * @param mixed $request
     * @param Collection|null $fields Optional pre-filtered fields collection
     * @return array Array of relation names or relation => constraint pairs
     */
    public function getWithExistsRelations($request, ?Collection $fields = null): array
    {
        $fields = $fields ?? $this->flattenFields($request)
            ->filter(fn($field) => $field->isAppliedInShowQuery());

        return $this->toAggregateRelations(
            $fields
                ->filter(fn($field) => $field instanceof Exists && $field->requiresWithExists())
                ->map(fn (Exists $field) => [$field->getExistsRelation(), $field->getExistsConstraint()])
        );
    }

    /**
     * Build the argument withCount()/withExists() expect: plain relation names as list
     * entries and constrained relations keyed by name (`['courses', 'notes' => Closure]`).
     * A nested `[['notes' => Closure]]` makes Eloquent call a method named `0`.
     *
     * @param Collection $pairs [relation, ?Closure] pairs
     */
    protected function toAggregateRelations(Collection $pairs): array
    {
        $relations = [];

        foreach ($pairs as [$relation, $constraint]) {
            if ($constraint === null) {
                $relations[] = $relation;
            } else {
                $relations[$relation] = $constraint;
            }
        }

        return $relations;
    }
}
