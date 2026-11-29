<?php

namespace SchoolAid\Nadota\Http\Services\Traits;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Arr;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;

/**
 * The `data` of a store / update / restore response: the saved record's attributes, flat
 * (the same keys the raw model had: `data.id`, `data.name`...), limited to the key, the
 * timestamps and the columns of the fields the detail view shows. Columns no field exposes
 * stay out; the record is re-read first so database defaults are there too.
 */
trait SerializesSavedRecord
{
    protected function savedRecordData(NadotaRequest $request, $resource, Model $model): array
    {
        if ($model->exists) {
            $model->refresh();
        }

        $columns = $resource->getSelectColumns($request, $resource->fieldsForShow($request, 'show', $model));

        $attributes = $model->attributesToArray();

        if (in_array('*', $columns, true)) {
            return $attributes;
        }

        $columns[] = $model->getKeyName();

        if ($model->usesTimestamps()) {
            $columns[] = $model->getCreatedAtColumn();
            $columns[] = $model->getUpdatedAtColumn();
        }

        if (method_exists($model, 'getDeletedAtColumn')) {
            $columns[] = $model->getDeletedAtColumn();
        }

        return Arr::only($attributes, array_values(array_unique(array_filter($columns))));
    }
}
