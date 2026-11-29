<?php

namespace SchoolAid\Nadota\Http\Services\Pipes;

use Closure;
use SchoolAid\Nadota\Http\DataTransferObjects\IndexRequestDTO;
use SchoolAid\Nadota\Http\Fields\Field;
use SchoolAid\Nadota\Http\Helpers\Helpers;

class ApplySortingPipe
{
    public function handle(IndexRequestDTO $data, Closure $next)
    {
        $sortField = $data->request->input('sortField') ?? null;
        $sortDirection = Helpers::sortDirection($data->request->input('sortDirection'));
        $fields = $data->getFields();

        if (!$sortField) {
            $this->applyDefaultSort($data, $fields);
            return $next($data);
        }

        /** @var Field $field */
        $field = $fields->first(fn($field) => $field->key() === $sortField);

        if (!$field || !$field->isSortable()) {
            $this->applyDefaultSort($data, $fields);
            return $next($data);
        }

        if ($field->isRelationship()) {
            $data->query = $field->applySorting($data->query, $sortDirection, $data->modelInstance);
        } else {
            $attribute = $field->getAttribute();
            $data->query->orderBy($attribute, $sortDirection);
        }

        return $next($data);
    }

    protected function applyDefaultSort(IndexRequestDTO $data, $fields): void
    {
        $defaultSort = $data->resource->getDefaultSort();

        if (!empty($defaultSort)) {
            $sortField = $defaultSort['field'] ?? null;
            $sortDirection = Helpers::sortDirection($defaultSort['direction'] ?? null);

            if ($sortField) {
                /** @var Field $field */
                $field = $fields->first(fn($field) => $field->key() === $sortField)
                    // A default sort may name a field the list does not show.
                    ?? $data->resource->flattenFields($data->request)->first(fn($field) => $field->key() === $sortField);

                if ($field) {
                    if ($field->isRelationship()) {
                        $data->query = $field->applySorting($data->query, $sortDirection, $data->modelInstance);
                    } else {
                        $data->query->orderBy($field->getAttribute(), $sortDirection);
                    }
                    return;
                }
            }
        }

        // Fallback: if table has timestamps, sort by created_at desc
        if ($data->modelInstance->usesTimestamps()) {
            $createdAtColumn = $data->modelInstance->getCreatedAtColumn();
            $data->query->orderBy($createdAtColumn, 'desc');
        }
    }
}
