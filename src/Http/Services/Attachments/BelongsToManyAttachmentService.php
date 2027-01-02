<?php

namespace SchoolAid\Nadota\Http\Services\Attachments;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany as BelongsToManyRelation;
use Illuminate\Database\Eloquent\Relations\MorphToMany as MorphToManyRelation;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;
use SchoolAid\Nadota\Http\Fields\Field;
use SchoolAid\Nadota\Http\Fields\Relations\BelongsToMany;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;

class BelongsToManyAttachmentService extends AbstractAttachmentService
{
    /**
     * Get attachable items for a BelongsToMany field.
     *
     * @param NadotaRequest $request
     * @param Model $parentModel
     * @param Field|BelongsToMany $field
     * @return JsonResponse
     */
    public function getAttachableItems(NadotaRequest $request, Model $parentModel, Field $field): JsonResponse
    {
        $relationName = $field->getRelation();
        $relation = $parentModel->{$relationName}();

        // The related model
        $relatedModel = $relation->getRelated();
        $relatedTable = $relatedModel->getTable();
        $relatedKeyName = $relatedModel->getKeyName();

        // Get IDs of already attached items (qualify column to avoid ambiguity)
        $attachedIds = $parentModel->{$relationName}()->pluck("{$relatedTable}.{$relatedKeyName}")->toArray();

        // Candidates (optionsQuery() + attachableQuery(), the same ones attach accepts) not attached yet.
        // MorphToMany and MorphedByMany also come here (they report `belongsToMany`) but do not extend
        // BelongsToMany: for them, the related query with the related resource's optionsQuery().
        $query = $field instanceof BelongsToMany
            ? $field->candidatesQuery($request, $parentModel)
            : $this->relatedOptionsQuery($request, $relatedModel, $field);

        if (!empty($attachedIds)) {
            $query->whereNotIn($relatedModel->qualifyColumn($relatedKeyName), $attachedIds);
        }

        // Get pagination params
        $params = $this->getPaginationParams($request);

        // Apply search if provided
        if (!empty($params['search'])) {
            $searchFields = $this->getSearchableFields($field);
            $this->applySearch($query, $params['search'], $searchFields);
        }

        // Apply ordering
        if (method_exists($field, 'getOrderBy') && $field->getOrderBy()) {
            $direction = method_exists($field, 'getOrderDirection') ? $field->getOrderDirection() : 'asc';
            $query->orderBy($field->getOrderBy(), $direction);
        }

        // Paginate
        $paginated = $query->paginate($params['per_page']);

        // Format response
        $items = collect($paginated->items())->map(function ($item) use ($field) {
            return [
                'id' => $item->getKey(),
                'label' => $this->getItemLabel($item, $field),
            ];
        });

        return response()->json([
            'success' => true,
            'data' => $items,
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
                'attached_count' => count($attachedIds),
            ]
        ]);
    }

    /**
     * The related query filtered by the related resource's optionsQuery(), for the fields this
     * service takes that are not a BelongsToMany (MorphToMany, MorphedByMany).
     */
    protected function relatedOptionsQuery(NadotaRequest $request, Model $relatedModel, Field $field): \Illuminate\Database\Eloquent\Builder
    {
        $query = $relatedModel->newQuery();
        $resourceClass = method_exists($field, 'getResource') ? $field->getResource() : null;

        if ($resourceClass) {
            $resource = new $resourceClass;
            // The related resource's getQuery() first: records it hides (tenant, ownership) are never candidates
            $query = $resource->getQuery($request, $relatedModel);

            if (method_exists($resource, 'optionsQuery')) {
                $query = $resource->optionsQuery($query, $request, []);
            }
        }

        // The field's own attachableQuery(), as BelongsToMany::candidatesQuery() applies it
        if (method_exists($field, 'getAttachableQueryCallback') && ($callback = $field->getAttachableQueryCallback())) {
            $callback($query);
        }

        return $query;
    }

    /**
     * Attach items to a BelongsToMany relationship.
     *
     * @param NadotaRequest $request
     * @param Model $parentModel
     * @param Field|BelongsToMany $field
     * @return JsonResponse
     */
    public function attach(NadotaRequest $request, Model $parentModel, Field $field): JsonResponse
    {
        $items = $this->getItemsFromRequest($request);

        if (empty($items)) {
            return $this->errorResponse('No items to attach');
        }

        $this->validatePivotRequest($request, $field);

        $relationName = $field->getRelation();
        $relation = $parentModel->{$relationName}();

        if ($rejected = $this->rejectedResponse($request, $parentModel, $field, $items)) {
            return $rejected;
        }

        // Check attachment limit
        if (method_exists($field, 'getAttachableLimit')) {
            $currentCount = $relation->count();
            $limitError = $this->checkAttachmentLimit($field, $currentCount, count($items));
            if ($limitError) {
                return $limitError;
            }
        }

        // Get pivot data
        $pivotData = $this->getPivotDataFromRequest($request);

        // Declared pivot columns only, and never the keys that say which rows these are
        $validatedPivot = $this->validatePivotData($field, $pivotData, $relation);

        // Filter out already attached items (qualify column to avoid ambiguity)
        $relatedModel = $relation->getRelated();
        $relatedTable = $relatedModel->getTable();
        $relatedKeyName = $relatedModel->getKeyName();
        // As stored, like rejectedIds(): a link the related model's global scopes hide is attached
        // already, and attaching it again would write a second pivot row
        $alreadyAttached = $parentModel->{$relationName}()->withoutGlobalScopes()
            ->pluck("{$relatedTable}.{$relatedKeyName}")->toArray();
        $toAttach = array_diff($items, $alreadyAttached);

        if (empty($toAttach)) {
            return $this->successResponse('All items are already attached', [
                'attached' => [],
                'count' => 0,
                'already_attached' => count($items),
            ]);
        }

        $toAttach = array_values($toAttach);

        $this->withHooks($request, 'Attach', $parentModel, $field, $toAttach, function () use ($relation, $toAttach, $validatedPivot, $pivotData) {
            // Attach with pivot data
            if (!empty($validatedPivot)) {
                // If pivot data is keyed by item ID, use that structure
                if ($this->isPivotKeyedById($pivotData)) {
                    $attachData = [];
                    foreach ($toAttach as $id) {
                        $attachData[$id] = $validatedPivot[$id] ?? [];
                    }
                    $relation->attach($attachData);
                } else {
                    // Same pivot data for all items
                    $relation->attach($toAttach, $validatedPivot);
                }
            } else {
                $relation->attach($toAttach);
            }

            return $toAttach;
        });

        $this->trackAttachmentAction('attach', $parentModel, $request, $field, ['attached' => $toAttach]);

        return $this->successResponse('Items attached successfully', [
            'attached' => $toAttach,
            'count' => count($toAttach),
        ]);
    }

    /**
     * Detach items from a BelongsToMany relationship.
     *
     * @param NadotaRequest $request
     * @param Model $parentModel
     * @param Field|BelongsToMany $field
     * @return JsonResponse
     */
    public function detach(NadotaRequest $request, Model $parentModel, Field $field): JsonResponse
    {
        $items = $this->getItemsFromRequest($request);

        if (empty($items)) {
            return $this->errorResponse('No items to detach');
        }

        $relationName = $field->getRelation();
        $relation = $parentModel->{$relationName}();

        // Resolve the IDs that are actually attached before detaching
        $relatedModel = $relation->getRelated();
        $qualifiedKey = $relatedModel->getTable() . '.' . $relatedModel->getKeyName();
        $actualIds = $parentModel->{$relationName}()
            ->whereIn($qualifiedKey, $items)
            ->pluck($qualifiedKey)
            ->toArray();

        // Only the links found through the scopes: one they hide is not this user's to remove
        $detached = 0;
        $this->withHooks($request, 'Detach', $parentModel, $field, $actualIds, function () use ($relation, $actualIds, &$detached) {
            $detached = empty($actualIds) ? 0 : $relation->detach($actualIds);

            return $actualIds;
        });

        $this->trackAttachmentAction('detach', $parentModel, $request, $field, ['detached' => $actualIds]);

        return $this->successResponse('Items detached successfully', [
            'detached' => $detached,
        ]);
    }

    /**
     * BelongsToMany supports sync.
     *
     * @return bool
     */
    public function supportsSync(): bool
    {
        return true;
    }

    /**
     * Sync items in a BelongsToMany relationship.
     *
     * @param NadotaRequest $request
     * @param Model $parentModel
     * @param Field|BelongsToMany $field
     * @return JsonResponse
     */
    public function sync(NadotaRequest $request, Model $parentModel, Field $field): JsonResponse
    {
        $items = $this->getItemsFromRequest($request);

        if ($items === null) {
            return $this->errorResponse('Invalid items format');
        }

        $this->validatePivotRequest($request, $field);

        $relationName = $field->getRelation();
        $relation = $parentModel->{$relationName}();

        if ($rejected = $this->rejectedResponse($request, $parentModel, $field, $items)) {
            return $rejected;
        }

        // Capture currently attached IDs before sync for audit trail
        $relatedModel = $relation->getRelated();
        $relatedKeyName = $relatedModel->getKeyName();
        $originalIds = $relation->pluck(
            $relatedModel->getTable() . '.' . $relatedKeyName
        )->toArray();

        // Check attachment limit for sync
        if (method_exists($field, 'getAttachableLimit')) {
            $limit = $field->getAttachableLimit();
            if ($limit !== null && count($items) > $limit) {
                return $this->errorResponse(
                    "Attachment limit exceeded. Maximum allowed: {$limit}",
                    422,
                    ['limit' => $limit, 'attempting' => count($items)]
                );
            }
        }

        // Declared pivot columns only, and never the keys that say which rows these are
        $pivotData = $this->validatePivotData($field, $this->getPivotDataFromRequest($request), $relation);

        // Check if detaching is enabled (default true for sync)
        $detaching = $request->get('detaching', true);

        // Links the scopes hide are kept, untouched: the user never saw them to leave them out
        $hidden = $field instanceof BelongsToMany ? $field->hiddenAttachedIds($parentModel) : [];

        $changes = $this->withHooks($request, 'Sync', $parentModel, $field, array_values($items), function () use ($relation, $items, $pivotData, $detaching, $hidden) {
            // Build sync data
            if (!empty($pivotData) && $this->isPivotKeyedById($pivotData)) {
                // Pivot data keyed by ID
                $syncData = [];
                foreach ($items as $id) {
                    $syncData[$id] = $pivotData[$id] ?? [];
                }
            } elseif (!empty($pivotData)) {
                // Same pivot data for all
                $syncData = [];
                foreach ($items as $id) {
                    $syncData[$id] = $pivotData;
                }
            } else {
                // No pivot data
                $syncData = array_fill_keys($items, []);
            }
            foreach ($hidden as $id) {
                $syncData[$id] ??= [];
            }
            $changes = $relation->sync($syncData, $detaching);

            // sync() keeps array_diff() keys on 'detached', which JSON-encode as an object
            return array_map('array_values', $changes);
        });

        $this->trackAttachmentAction(
            'sync',
            $parentModel,
            $request,
            $field,
            $changes,
            ['attached_before' => $originalIds]
        );

        return $this->successResponse('Items synced successfully', [
            'attached' => $changes['attached'] ?? [],
            'detached' => $changes['detached'] ?? [],
            'updated' => $changes['updated'] ?? [],
        ]);
    }

    /**
     * 422 when an id is neither an option of the field nor already attached (or does not exist):
     * before, an unknown id was a foreign key 500 and a hidden one was attached anyway.
     */
    protected function rejectedResponse(NadotaRequest $request, Model $parentModel, Field $field, array $items): ?JsonResponse
    {
        $rejected = $field instanceof BelongsToMany
            ? $field->rejectedIds($request, $parentModel, $items)
            : $this->rejectedMorphIds($request, $parentModel, $field, $items);

        return empty($rejected)
            ? null
            : $this->errorResponse('Some items cannot be attached: they are not available', 422, ['rejected' => $rejected]);
    }

    /**
     * The same check as BelongsToMany::rejectedIds() for MorphToMany / MorphedByMany: ids that are
     * neither candidates (related getQuery() + optionsQuery() + attachableQuery()) nor attached
     * already (as stored). Ids that do not exist are rejected too.
     *
     * @param array<int, mixed> $items
     * @return array<int, mixed>
     */
    protected function rejectedMorphIds(NadotaRequest $request, Model $parentModel, Field $field, array $items): array
    {
        $ids = array_values(array_unique(array_map('strval', $items)));

        if (empty($ids)) {
            return [];
        }

        $relation = $parentModel->{$field->getRelation()}();
        $relatedModel = $relation->getRelated();
        $relatedKey = $relatedModel->qualifyColumn($relatedModel->getKeyName());

        $attached = $relation->withoutGlobalScopes()->whereIn($relatedKey, $ids)->pluck($relatedKey)->map(fn ($id) => (string) $id)->all();
        $candidates = $this->relatedOptionsQuery($request, $relatedModel, $field)
            ->whereIn($relatedKey, $ids)
            ->pluck($relatedKey)
            ->map(fn ($id) => (string) $id)
            ->all();

        $rejected = array_diff($ids, $attached, $candidates);

        // Returned as the client sent them (an int stays an int)
        return collect($items)
            ->filter(fn ($id) => in_array((string) $id, $rejected, true))
            ->unique(fn ($id) => (string) $id)
            ->values()
            ->all();
    }

    /**
     * Validate the attach/sync request shape and the pivot values against the rules of the
     * field's pivotFields() (422 with `errors`). `pivot` is either one row for every item
     * (`{"pivot": {"score": 5}}`, errors under `pivot.score`) or rows keyed by item id
     * (`{"pivot": {"3": {"score": 5}}}`, errors under `pivot.3.score`).
     *
     * @throws ValidationException
     */
    protected function validatePivotRequest(NadotaRequest $request, Field $field): void
    {
        $rules = ['pivot' => ['nullable', 'array']];
        $messages = [];
        $pivot = $request->input('pivot');
        $keyedById = is_array($pivot) && $this->isPivotKeyedById($pivot);
        $prefix = $keyedById ? 'pivot.*.' : 'pivot.';

        $pivotFields = method_exists($field, 'getPivotFields') ? $field->getPivotFields() : [];

        foreach ($pivotFields as $pivotField) {
            if (!is_object($pivotField) || !method_exists($pivotField, 'getRules')) {
                continue;
            }

            $attribute = $pivotField->getAttribute();
            $fieldRules = $pivotField->getRules();

            if ($keyedById) {
                $rules['pivot.*'] = ['array'];
            }

            if (!empty($fieldRules)) {
                $rules[$prefix . $attribute] = $fieldRules;
            }

            if (method_exists($pivotField, 'getValidationMessages')) {
                foreach ($pivotField->getValidationMessages() as $key => $message) {
                    $messages[$prefix . $key] = $message;
                }
            }
        }

        Validator::make($request->all(), $rules, $messages)->validate();
    }

    /**
     * Check if pivot data is keyed by item ID.
     *
     * @param array $pivotData
     * @return bool
     */
    protected function isPivotKeyedById(array $pivotData): bool
    {
        if (empty($pivotData)) {
            return false;
        }

        // Check if first key is numeric (item ID) and value is array
        $firstKey = array_key_first($pivotData);
        $firstValue = $pivotData[$firstKey] ?? null;

        return is_numeric($firstKey) && is_array($firstValue);
    }

    /**
     * Validate pivot data against field's pivot fields.
     *
     * @param Field|BelongsToMany $field
     * @param array $pivotData
     * @return array Validated and filtered pivot data
     */
    protected function validatePivotData(Field $field, array $pivotData, ?BelongsToManyRelation $relation = null): array
    {
        if (empty($pivotData)) {
            return [];
        }

        $allowedColumns = method_exists($field, 'getPivotColumns') ? $field->getPivotColumns() : [];
        $reserved = $relation ? $this->reservedPivotColumns($relation) : [];

        $filter = function (array $row) use ($allowedColumns, $reserved): array {
            if (!empty($allowedColumns)) {
                $row = array_intersect_key($row, array_flip($allowedColumns));
            }

            return array_diff_key($row, array_flip($reserved));
        };

        if ($this->isPivotKeyedById($pivotData)) {
            return array_map(fn ($row) => is_array($row) ? $filter($row) : [], $pivotData);
        }

        return $filter($pivotData);
    }

    /**
     * Pivot columns a payload may never set: the parent and related keys (and the morph type),
     * which come from the URL and `items` (otherwise `{"student_id": 2}` writes a row for another
     * parent, past the check made for this one), and the timestamps Eloquent manages.
     *
     * @return string[]
     */
    protected function reservedPivotColumns(BelongsToManyRelation $relation): array
    {
        $columns = [
            $relation->getForeignPivotKeyName(),
            $relation->getRelatedPivotKeyName(),
            $relation->createdAt(),
            $relation->updatedAt(),
        ];

        if ($relation instanceof MorphToManyRelation) {
            $columns[] = $relation->getMorphType();
        }

        return array_values(array_filter($columns));
    }
}
