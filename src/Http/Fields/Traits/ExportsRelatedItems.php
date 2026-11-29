<?php

namespace SchoolAid\Nadota\Http\Fields\Traits;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Http\Request;
use SchoolAid\Nadota\Contracts\ResourceInterface;

/**
 * Export of a to-many relation field (HasMany, HasManyThrough, BelongsToMany, MorphMany,
 * MorphToMany, MorphedByMany): the related items' labels joined with the export separator.
 *
 * The export service eager-loads the relation once per chunk (getExportEagerLoads()), so a
 * row does not query on its own; called outside it, the relation is queried per model.
 */
trait ExportsRelatedItems
{
    /**
     * Relations to eager-load for each export chunk: the field's relation, ordered by the
     * related key and limited per parent to exportLimit().
     *
     * @return array<string, \Closure>
     */
    public function getExportEagerLoads(): array
    {
        return [$this->getRelation() => fn ($query) => $this->constrainExportQuery($query)];
    }

    /**
     * Resolve the field value for export: the related labels joined with the separator.
     */
    public function resolveForExport(Request $request, Model $model, ?ResourceInterface $resource): mixed
    {
        $relationName = $this->getRelation();

        if (!method_exists($model, $relationName)) {
            return '';
        }

        $items = $model->relationLoaded($relationName)
            ? $model->getRelation($relationName)
            : $this->constrainExportQuery($model->{$relationName}())->get();

        if ($items->isEmpty()) {
            return '';
        }

        $attribute = $this->exportAttribute ?? $this->displayAttribute ?? $this->guessDisplayAttribute($items->first());

        // Only missing values are dropped: "0" or 0 are labels too
        return $items
            ->map(fn ($item) => $item->{$attribute} ?? $item->getKey())
            ->reject(fn ($value) => $value === null || $value === '')
            ->implode($this->exportSeparator);
    }

    /**
     * Stable item order (related key) and the per-parent export limit.
     */
    protected function constrainExportQuery($query)
    {
        $relation = $query instanceof Relation ? $query : null;

        if ($relation) {
            $relation->orderBy($relation->getRelated()->getQualifiedKeyName());
        }

        if ($this->exportLimit !== null) {
            $query->limit($this->exportLimit);
        }

        return $query;
    }

    /**
     * Guess the best display attribute for export.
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
}
