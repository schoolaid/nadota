<?php

namespace SchoolAid\Nadota\Http\Fields\Traits;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use SchoolAid\Nadota\Contracts\ResourceInterface;

/**
 * Export of a single-value relation field that is not a HasOne (HasOneThrough, MorphOne):
 * the related record's label, like HasOne. The field must implement resolveLabel().
 */
trait ExportsRelatedLabel
{
    /**
     * Exported as one value, so ResourceExportable keeps it in the export when it is on the index.
     */
    public function exportsAsSingleValue(): bool
    {
        return true;
    }

    /**
     * Resolve the field value for export: the label of the related record, from the field's
     * own related resource.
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

        $relatedResourceClass = $this->getResource();

        return $this->resolveLabel($relatedModel, $relatedResourceClass ? new $relatedResourceClass() : null);
    }
}
