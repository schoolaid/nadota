<?php

namespace SchoolAid\Nadota\Http\Services\Traits;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Validation\Rule;
use SchoolAid\Nadota\Contracts\ResourceInterface;
use SchoolAid\Nadota\Http\Fields\Relations\MorphTo;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;

/**
 * Trait for processing fields in store/update operations.
 *
 * Provides common functionality for filtering fields, building
 * validation rules, and collecting attributes.
 */
trait ProcessesFields
{
    /**
     * Filter fields for store operation: the fields of the create form (sections included) that
     * are writable.
     *
     * @param ResourceInterface $resource
     * @param NadotaRequest $request
     * @return Collection
     */
    protected function filterFieldsForStore(ResourceInterface $resource, NadotaRequest $request): Collection
    {
        return $this->writableFields($resource->flattenFieldsVisibleFor($request, 'isShowOnCreation'));
    }

    /**
     * Filter fields for update operation: the fields of the edit form (sections included) that
     * are writable. Visibility is evaluated with the record, as the edit form does.
     *
     * @param ResourceInterface $resource
     * @param NadotaRequest $request
     * @param Model|null $model The record being updated
     * @return Collection
     */
    protected function filterFieldsForUpdate(ResourceInterface $resource, NadotaRequest $request, ?Model $model = null): Collection
    {
        return $this->writableFields($resource->flattenFieldsVisibleFor($request, 'isShowOnUpdate', $model));
    }

    /**
     * Drop the fields a request may not write: readonly, disabled and computed ones.
     *
     * @param Collection $fields
     * @return Collection
     */
    protected function writableFields(Collection $fields): Collection
    {
        return $fields
            ->filter(fn ($field) => !$field->isReadonly() && !$field->isDisabled() && !$field->isComputed())
            ->values();
    }

    /**
     * Build validation rules from fields.
     *
     * @param Collection $fields
     * @param Model|null $model For update operations, to replace :id placeholder
     * @param Request|null $request Lets a field pick its rules from the request (DynamicField)
     * @return array
     */
    protected function buildValidationRules(Collection $fields, ?Model $model = null, ?Request $request = null): array
    {
        $isUpdate = $model !== null;
        $rules = [];

        foreach ($fields as $field) {
            if ($request !== null && method_exists($field, 'prepareForValidation')) {
                $field->prepareForValidation($request, $model);
            }

            if ($field instanceof MorphTo) {
                $this->addMorphToRules($field, $rules, $model);
            } else {
                $fieldRules = method_exists($field, 'getRulesFor')
                    ? $field->getRulesFor($isUpdate)
                    : $field->getRules();

                $rules[$field->getValidationKey()] = $model
                    ? $this->replaceIdPlaceholder($fieldRules, $model)
                    : $fieldRules;

                // Support for nested validation rules (e.g., array fields with items)
                if (method_exists($field, 'getNestedRules')) {
                    $nestedRules = $field->getNestedRules();
                    foreach ($nestedRules as $key => $nestedRule) {
                        $rules[$key] = $model
                            ? $this->replaceIdPlaceholder($nestedRule, $model)
                            : $nestedRule;
                    }
                }
            }
        }

        return $rules;
    }

    /**
     * Collect the fields' custom validation messages.
     *
     * @param Collection $fields
     * @return array
     */
    protected function buildValidationMessages(Collection $fields): array
    {
        return $fields
            ->filter(fn ($field) => method_exists($field, 'getValidationMessages'))
            ->flatMap(fn ($field) => $field->getValidationMessages())
            ->all();
    }

    /**
     * Add validation rules for MorphTo field.
     *
     * MorphTo fields need validation for both type and id attributes.
     *
     * @param MorphTo $field
     * @param array $rules
     * @param Model|null $model
     * @return void
     */
    protected function addMorphToRules(MorphTo $field, array &$rules, ?Model $model = null): void
    {
        $typeAttribute = $field->getMorphTypeAttribute();
        $idAttribute = $field->getMorphIdAttribute();
        // The context rules (creationRules()/updateRules()) apply as for every other field
        $fieldRules = $field->getRulesFor($model !== null);

        // The type must be one of the declared morph types: an unknown one was stored as null or,
        // through ResourceManager, answered with a 500
        $typeValues = $field->getMorphTypeValues();
        if ($typeValues !== []) {
            $typeRule = (string) Rule::in($typeValues);
            $declared = $fieldRules[$typeAttribute] ?? null;
            $declared = $model && $declared !== null ? $this->replaceIdPlaceholder($declared, $model) : $declared;

            $rules[$typeAttribute] = match (true) {
                is_string($declared) => $declared . '|' . $typeRule,
                is_array($declared) => [...$declared, $typeRule],
                default => ['nullable', $typeRule],
            };
            unset($fieldRules[$typeAttribute]);
        }

        if (empty($fieldRules)) {
            return;
        }

        // Rules without a key (required(), rules(['integer'])) belong to the id column
        $looseRules = array_values(array_filter($fieldRules, 'is_int', ARRAY_FILTER_USE_KEY));

        // Rules keyed by the type and id columns
        if (isset($fieldRules[$typeAttribute])) {
            $rules[$typeAttribute] = $model
                ? $this->replaceIdPlaceholder($fieldRules[$typeAttribute], $model)
                : $fieldRules[$typeAttribute];
        }

        $idRules = $fieldRules[$idAttribute] ?? ($looseRules ?: null);

        if ($idRules !== null) {
            $rules[$idAttribute] = $model
                ? $this->replaceIdPlaceholder($idRules, $model)
                : $idRules;
        }
    }

    /**
     * Collect all attributes from fields for validation.
     *
     * @param Collection $fields
     * @return array
     */
    protected function collectFieldAttributes(Collection $fields): array
    {
        $attributes = [];

        foreach ($fields as $field) {
            if ($field instanceof MorphTo) {
                $attributes[] = $field->getMorphTypeAttribute();
                $attributes[] = $field->getMorphIdAttribute();
            } else {
                $attributes[] = $field->getAttribute();
            }
        }

        return $attributes;
    }

    /**
     * Replace :id placeholder in validation rules.
     *
     * @param mixed $rules
     * @param Model $model
     * @return mixed
     */
    protected function replaceIdPlaceholder(mixed $rules, Model $model): mixed
    {
        $modelId = $model->getKey();

        if (is_array($rules)) {
            foreach ($rules as &$rule) {
                if (is_string($rule)) {
                    $rule = str_replace(':id', $modelId, $rule);
                }
            }
            return $rules;
        }

        if (is_string($rules)) {
            return str_replace(':id', $modelId, $rules);
        }

        return $rules;
    }

    /**
     * Get fields that support afterSave.
     *
     * @param Collection $fields
     * @return Collection
     */
    protected function getAfterSaveFields(Collection $fields): Collection
    {
        return $fields->filter(function ($field) {
            return method_exists($field, 'supportsAfterSave')
                && $field->supportsAfterSave();
        });
    }
}
