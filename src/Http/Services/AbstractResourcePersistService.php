<?php

namespace SchoolAid\Nadota\Http\Services;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;
use SchoolAid\Nadota\Contracts\ResourceInterface;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;
use SchoolAid\Nadota\Http\Services\Traits\HandlesServiceExceptions;
use SchoolAid\Nadota\Http\Services\Traits\ProcessesFields;
use SchoolAid\Nadota\Http\Services\Traits\SerializesSavedRecord;
use SchoolAid\Nadota\Http\Traits\TracksActionEvents;

/**
 * Abstract base service for store and update operations.
 *
 * Uses Template Method pattern to define the algorithm structure
 * while allowing subclasses to customize specific steps.
 */
abstract class AbstractResourcePersistService
{
    use HandlesServiceExceptions;
    use ProcessesFields;
    use SerializesSavedRecord;
    use TracksActionEvents;

    /**
     * Handle the persist operation.
     *
     * @param NadotaRequest $request
     * @param mixed|null $id Optional ID for update operations
     * @return JsonResponse
     */
    public function handle(NadotaRequest $request, mixed $id = null): JsonResponse
    {
        $this->prepareRequest($request);

        $resource = $request->getResource();
        $model = $this->getModel($request, $resource, $id);

        $this->authorize($request, $model);

        $fields = $this->filterFields($resource, $request, $this->isUpdate() ? $model : null);

        if ($this->isPartialUpdate($request)) {
            $fields = $this->onlyFieldsInRequest($fields, $request);
        }

        $this->normalizeEmptyArrayInputs($fields, $request);

        $this->normalizeFieldInputs($fields, $request, $model);

        $rules = $this->buildValidationRules($fields, $this->isUpdate() ? $model : null, $request);

        $validator = Validator::make($request->all(), $rules, $this->buildValidationMessages($fields));

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $this->dropExcludedInputs($rules, $validator->validated(), $request);

        $attributes = $this->collectFieldAttributes($fields);

        $validatedData = $validator->safe()->only($attributes);

        // Store original data for update tracking
        $originalData = $this->isUpdate() ? $model->getAttributes() : null;

        $transactionLevel = DB::transactionLevel();
        $committing = false;

        try {
            DB::beginTransaction();

            // Call resource hook before operation
            $this->callBeforeHook($resource, $model, $request);

            // Process fields (beforeSave + fill)
            $this->processFields($fields, $request, $model, $resource, $validatedData);

            // Save the model
            $saved = $model->save();

            // Process afterSave for fields that need it (relations)
            $this->processAfterSave($fields, $request, $model);

            // Call resource hook after operation
            $this->callAfterHook($resource, $model, $request, $originalData);

            // Track the action
            $this->trackAction($model, $request, $validatedData, $originalData);

            // Cancelled by a model event, and not saved some other way (an observer's saveQuietly())
            $saved = $saved !== false || !$model->isDirty();
            $committing = true;
            DB::commit();
        } catch (\Throwable $e) {
            if ($committing && DB::transactionLevel() <= $transactionLevel) {
                // The save is committed and an after-commit callback failed: the record already
                // points to the new files
                $this->settlePendingFiles($fields, $model, $saved);
            } else {
                DB::rollBack();
                $this->discardPendingFiles($fields);
            }

            // abort(403), a ValidationException (422)... keep their status
            if ($this->carriesHttpResponse($e)) {
                throw $e;
            }

            return $this->errorResponse($e);
        }

        $this->settlePendingFiles($fields, $model, $saved);

        return $this->successResponse($model, $request, $resource);
    }

    /**
     * Fields fill themselves from the request, so an attribute the validator excluded
     * (`exclude_if`, `exclude_unless`, `exclude_with`, `exclude`...) is taken out of the request:
     * it has rules and was sent, but it is not in the validated data. Otherwise it would be stored,
     * without the rules that came after the exclusion. It is taken out of the query string, the
     * body (form or JSON) and the uploaded files alike (QA B2-bis).
     *
     * Nested keys too (`metadata.discount` from KeyValue::keyRules(), `items.0` from an
     * ArrayField's item rules): only that key goes, the rest of the parent value is kept. A `*` is
     * expanded against the request. (The validator's own rules can't be used: it deletes the rules
     * of what it excludes.)
     *
     * On an update an excluded input keeps what is stored, as an excluded attribute does (it is
     * not filled): the request remembers what was taken out (NadotaRequest::excludedInputPaths())
     * so KeyValue keeps the stored value of an excluded key and ArrayField the stored list. A
     * parent the removal leaves empty goes too, so a request that only carried excluded keys does
     * not touch the field (QA B1 of v2.1.2).
     *
     * @param array<string, mixed> $rules
     * @param array<string, mixed> $validated
     */
    protected function dropExcludedInputs(array $rules, array $validated, NadotaRequest $request): void
    {
        $input = $request->all();
        $excluded = [];

        foreach (array_keys($rules) as $attribute) {
            if (!is_string($attribute) || $attribute === '') {
                continue;
            }

            foreach ($this->expandPath($input, $this->ruleKeyPath($attribute)) as $path) {
                if (!$this->hasPath($validated, $path)) {
                    $excluded[] = $path;
                }
            }
        }

        // From every source: a value in the query string would still be filled
        $request->excludeInputPaths($excluded);
    }

    /**
     * The segments of a rule key: `metadata.discount` → `['metadata', 'discount']`. An escaped dot
     * (`metadata.a\.b`, from KeyValue) is part of the segment.
     *
     * @return array<int, string>
     */
    private function ruleKeyPath(string $attribute): array
    {
        return array_map(
            fn (string $segment) => str_replace('\\.', '.', $segment),
            preg_split('/(?<!\\\\)\./', $attribute)
        );
    }

    /**
     * The paths of $data a rule key path points to, with each `*` replaced by the keys there. Only
     * paths present in $data come back.
     *
     * @param array<int, string> $path
     * @return array<int, array<int, string>>
     */
    private function expandPath(mixed $data, array $path, array $prefix = []): array
    {
        if ($path === []) {
            return [$prefix];
        }

        if (!is_array($data)) {
            return [];
        }

        $segment = array_shift($path);
        $keys = $segment === '*' ? array_keys($data) : (array_key_exists($segment, $data) ? [$segment] : []);
        $paths = [];

        foreach ($keys as $key) {
            array_push($paths, ...$this->expandPath($data[$key], $path, [...$prefix, (string) $key]));
        }

        return $paths;
    }

    /**
     * @param array<int, string> $path
     */
    private function hasPath(mixed $data, array $path): bool
    {
        foreach ($path as $segment) {
            if (!is_array($data) || !array_key_exists($segment, $data)) {
                return false;
            }

            $data = $data[$segment];
        }

        return true;
    }

    /**
     * Turn the '[]' a multipart form sends for an empty array into the field's empty value (an
     * empty array, or null for CheckboxList), only for fields that expect an array, so `array`
     * rules accept it and the field can be cleared.
     *
     * @param Collection $fields
     * @param NadotaRequest $request
     * @return void
     */
    protected function normalizeEmptyArrayInputs(Collection $fields, NadotaRequest $request): void
    {
        foreach ($fields as $field) {
            if (! method_exists($field, 'expectsArrayInput') || ! $field->expectsArrayInput()) {
                continue;
            }

            $attribute = $field->getAttribute();

            if ($request->input($attribute) === '[]') {
                $request->merge([$attribute => $field->emptyArrayInputValue()]);
            }
        }
    }

    /**
     * Let fields turn what the form sends into the value they store, before validation, so the
     * rules see that value (e.g. Json decodes its text). Only for inputs present in the request.
     *
     * @param Collection $fields
     * @param NadotaRequest $request
     * @return void
     */
    protected function normalizeFieldInputs(Collection $fields, NadotaRequest $request, ?Model $model = null): void
    {
        foreach ($fields as $field) {
            if (! method_exists($field, 'normalizeInput')) {
                continue;
            }

            $attribute = $field->getAttribute();

            if ($request->exists($attribute)) {
                // The model (new on store) lets a field decide by its cast (Code over a JSON column)
                $request->merge([$attribute => $field->normalizeInput($request->input($attribute), $model)]);
            }
        }
    }

    /**
     * Prepare the request (resource resolution, etc.)
     *
     * @param NadotaRequest $request
     * @return void
     */
    protected function prepareRequest(NadotaRequest $request): void
    {
        if ($this->isUpdate()) {
            $request->prepareResource();
        }
    }

    /**
     * Get the model for the operation.
     *
     * @param NadotaRequest $request
     * @param ResourceInterface $resource
     * @param mixed $id
     * @return Model
     */
    abstract protected function getModel(NadotaRequest $request, ResourceInterface $resource, $id): Model;

    /**
     * Authorize the operation.
     *
     * @param NadotaRequest $request
     * @param Model $model
     * @return void
     */
    protected function authorize(NadotaRequest $request, Model $model): void
    {
        $request->authorized($this->getAuthorizationAction(), $this->isUpdate() ? $model : null);
    }

    /**
     * Get the authorization action name.
     *
     * @return string
     */
    abstract protected function getAuthorizationAction(): string;

    /**
     * Filter fields for this operation.
     *
     * @param ResourceInterface $resource
     * @param NadotaRequest $request
     * @return Collection
     */
    abstract protected function filterFields(ResourceInterface $resource, NadotaRequest $request, ?Model $model = null): Collection;

    /**
     * Whether the request only changes the attributes it sends (PATCH), instead of the whole
     * record (PUT).
     *
     * @param NadotaRequest $request
     * @return bool
     */
    protected function isPartialUpdate(NadotaRequest $request): bool
    {
        return $this->isUpdate() && $request->isMethod('PATCH');
    }

    /**
     * Keep the fields whose attributes the request carries, so a PATCH validates and writes only
     * those (a required field left out is neither required nor touched).
     *
     * @param Collection $fields
     * @param NadotaRequest $request
     * @return Collection
     */
    protected function onlyFieldsInRequest(Collection $fields, NadotaRequest $request): Collection
    {
        return $fields
            ->filter(function ($field) use ($request) {
                // Relations that sync after save read the request by key() (BelongsToMany…)
                $attributes = [...$this->collectFieldAttributes(collect([$field])), $field->key()];

                foreach ($attributes as $attribute) {
                    if ($attribute !== '' && $request->exists($attribute)) {
                        return true;
                    }
                }

                return false;
            })
            ->values();
    }

    /**
     * Process all fields for the operation.
     *
     * @param Collection $fields
     * @param NadotaRequest $request
     * @param Model $model
     * @param ResourceInterface $resource
     * @param array $validatedData
     * @return void
     */
    protected function processFields(
        Collection $fields,
        NadotaRequest $request,
        Model $model,
        ResourceInterface $resource,
        array $validatedData
    ): void {
        $operation = $this->isUpdate() ? 'update' : 'store';

        $fields->each(function ($field) use ($request, $model, $resource, $validatedData, $operation) {
            // Call beforeSave if the field supports it
            if (method_exists($field, 'beforeSave')) {
                $field->beforeSave($request, $model, $operation);
            }

            // Fill the field
            $this->fillField($field, $request, $model, $resource, $validatedData);
        });
    }

    /**
     * Fill a single field.
     *
     * Every field fills itself (Field::fill() and its overrides: casting, files, relations); the
     * fields reaching here already passed the writability check of filterFields().
     *
     * @param mixed $field
     * @param NadotaRequest $request
     * @param Model $model
     * @param ResourceInterface $resource
     * @param array $validatedData
     * @return void
     */
    protected function fillField(
        $field,
        NadotaRequest $request,
        Model $model,
        ResourceInterface $resource,
        array $validatedData
    ): void {
        // Skip fields that explicitly opt out of filling (custom fields using afterSave)
        if (method_exists($field, 'shouldSkipFill') && $field->shouldSkipFill()) {
            return;
        }

        $field->fill($request, $model);
    }

    /**
     * Process afterSave for fields that support it.
     *
     * @param Collection $fields
     * @param NadotaRequest $request
     * @param Model $model
     * @return void
     */
    protected function processAfterSave(Collection $fields, NadotaRequest $request, Model $model): void
    {
        $fields->each(function ($field) use ($request, $model) {
            if (method_exists($field, 'supportsAfterSave') && $field->supportsAfterSave()) {
                $field->afterSave($request, $model);
            }
        });
    }

    /**
     * Delete the files the committed save left without a record: the replaced ones, or the new ones
     * when a model event cancelled the save (`saving`, `updating`... returned false).
     */
    private function settlePendingFiles(Collection $fields, Model $model, bool $saved): void
    {
        $saved ? $this->commitPendingFiles($fields, $model) : $this->discardPendingFiles($fields);
    }

    /**
     * Let file fields delete the files they replaced, now that the save committed.
     *
     * @param Collection $fields
     * @param Model $model
     * @return void
     */
    protected function commitPendingFiles(Collection $fields, Model $model): void
    {
        $fields->each(function ($field) use ($model) {
            if (method_exists($field, 'commitPendingFiles')) {
                $field->commitPendingFiles($model);
            }
        });
    }

    /**
     * Let file fields delete the files they stored, since the save was rolled back.
     *
     * @param Collection $fields
     * @return void
     */
    protected function discardPendingFiles(Collection $fields): void
    {
        $fields->each(function ($field) {
            if (method_exists($field, 'discardPendingFiles')) {
                $field->discardPendingFiles();
            }
        });
    }

    /**
     * Call the before hook on the resource.
     *
     * @param ResourceInterface $resource
     * @param Model $model
     * @param NadotaRequest $request
     * @return void
     */
    abstract protected function callBeforeHook(ResourceInterface $resource, Model $model, NadotaRequest $request): void;

    /**
     * Call the after hook on the resource.
     *
     * @param ResourceInterface $resource
     * @param Model $model
     * @param NadotaRequest $request
     * @param array|null $originalData
     * @return void
     */
    abstract protected function callAfterHook(
        ResourceInterface $resource,
        Model $model,
        NadotaRequest $request,
        ?array $originalData
    ): void;

    /**
     * Track the action event.
     *
     * @param Model $model
     * @param NadotaRequest $request
     * @param array $validatedData
     * @param array|null $originalData
     * @return void
     */
    abstract protected function trackAction(
        Model $model,
        NadotaRequest $request,
        array $validatedData,
        ?array $originalData
    ): void;

    /**
     * Check if this is an update operation.
     *
     * @return bool
     */
    abstract protected function isUpdate(): bool;

    /**
     * Get the success message.
     *
     * @return string
     */
    abstract protected function getSuccessMessage(): string;

    /**
     * Get the success status code.
     *
     * @return int
     */
    abstract protected function getSuccessStatusCode(): int;

    /**
     * Get the error message.
     *
     * @return string
     */
    abstract protected function getErrorMessage(): string;

    /**
     * Build the success response.
     *
     * @param Model $model
     * @param NadotaRequest $request
     * @param ResourceInterface $resource
     * @return JsonResponse
     */
    protected function successResponse(Model $model, NadotaRequest $request, ResourceInterface $resource): JsonResponse
    {
        return response()->json([
            'message' => $this->getSuccessMessage(),
            'data' => $this->savedRecordData($request, $resource, $model),
        ], $this->getSuccessStatusCode());
    }

    /**
     * Build the error response.
     *
     * @param \Throwable $e
     * @return JsonResponse
     */
    protected function errorResponse(\Throwable $e): JsonResponse
    {
        return $this->serverErrorResponse($this->getErrorMessage(), $e);
    }
}
