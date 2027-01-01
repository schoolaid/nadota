<?php

namespace SchoolAid\Nadota\Http\Services;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;
use SchoolAid\Nadota\Contracts\ActionInterface;
use SchoolAid\Nadota\Http\Actions\Action;
use SchoolAid\Nadota\Http\Actions\ActionResponse;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;
use SchoolAid\Nadota\Http\Services\Traits\ProcessesFields;
use SchoolAid\Nadota\Models\ActionEvent;

class ActionExecutionService
{
    use ProcessesFields;

    protected ActionEventService $actionEventService;

    public function __construct(ActionEventService $actionEventService)
    {
        $this->actionEventService = $actionEventService;
    }

    /**
     * Find an action by its key within a resource.
     */
    public function findAction(NadotaRequest $request, string $actionKey): ?ActionInterface
    {
        $resource = $request->getResource();
        $actions = $resource->actions($request);

        foreach ($actions as $action) {
            if ($action::getKey() === $actionKey) {
                return $action;
            }
        }

        return null;
    }

    /**
     * Execute an action on the given model IDs.
     */
    public function execute(
        NadotaRequest $request,
        ActionInterface $action,
        array $modelIds
    ): ActionResponse {
        $resource = $request->getResource();

        // Get the models
        $models = $this->getModels($request, $modelIds, $resource->usesSoftDeletes());

        $this->selectModels($action, $models);

        // The action's fields declare rules(): enforce them before anything runs
        $this->validateFields($request, $action);

        // Authorize the action for each model
        $authorizedModels = $this->filterAuthorizedModels($request, $action, $models);

        if ($authorizedModels->isEmpty() && !$action->isStandalone()) {
            // Ids that match no record (deleted, or hidden by getQuery()) are not an authorization problem
            return $models->isEmpty()
                ? ActionResponse::danger('The selected resources were not found.')
                : ActionResponse::danger('You are not authorized to run this action on the selected resources.');
        }

        // Execute the action and log it, as failed when handle() throws
        $result = $this->handleAndLog($request, $action, $authorizedModels, $resource);

        // Ensure we return an ActionResponse
        if ($result instanceof ActionResponse) {
            return $result;
        }

        // If the action returns nothing, return a default success message
        return ActionResponse::message('Action executed successfully.');
    }

    /**
     * Load the records a request names for an action's fields (the `resources[]` the actions
     * and fields endpoints accept), through getQuery() like execute does, and require `view`
     * on each: the fields may show the record's current state. An id that does not resolve
     * (unknown, or hidden by getQuery()) is a 404.
     *
     * @return Collection<int, Model>
     */
    public function resolveSelectedModels(NadotaRequest $request, array $modelIds): Collection
    {
        $modelIds = array_values(array_unique(array_map('strval', $modelIds)));
        $models = $this->getModels($request, $modelIds, $request->getResource()->usesSoftDeletes());

        if ($models->count() !== count($modelIds)) {
            abort(404, 'Resource not found.');
        }

        $models->each(fn (Model $model) => $request->authorized('view', $model));

        return $models;
    }

    /**
     * Hand the records to the action so fields() can read them (selectedModels()).
     */
    public function selectModels(ActionInterface $action, Collection $models): void
    {
        if ($action instanceof Action) {
            $action->withSelectedModels($models);
        }
    }

    /**
     * Validate the request against the rules of the action's fields (422 with `errors`).
     *
     * @throws ValidationException
     */
    public function validateFields(NadotaRequest $request, ActionInterface $action): void
    {
        $fields = collect($action->fields($request))
            ->filter(fn ($field) => is_object($field) && method_exists($field, 'getRules') && method_exists($field, 'getAttribute'))
            ->values();

        if ($fields->isEmpty()) {
            return;
        }

        $rules = array_filter($this->buildValidationRules($fields));

        if (empty($rules)) {
            return;
        }

        Validator::make($request->all(), $rules, $this->buildValidationMessages($fields))->validate();
    }

    /**
     * Get the selected models through the resource's getQuery(), so the scoping an app puts there
     * (tenant, ownership) also limits what an action can touch. Ids outside it behave as unknown ids.
     */
    protected function getModels(NadotaRequest $request, array $modelIds, bool $withTrashed = false): Collection
    {
        if (empty($modelIds)) {
            return collect();
        }

        $query = $request->getResource()->getQuery($request)->whereKey($modelIds);

        if ($withTrashed) {
            $query->withTrashed();
        }

        return $query->get();
    }

    /**
     * Filter models based on authorization.
     */
    protected function filterAuthorizedModels(
        NadotaRequest $request,
        ActionInterface $action,
        Collection $models
    ): Collection {
        return $models->filter(function (Model $model) use ($request, $action) {
            return $action->authorizedToRun($request, $model);
        });
    }

    /**
     * Run the action's handle() and log the run.
     *
     * A failure is logged with status 'failed' and the exception message (a database
     * error without its SQL), then rethrown so the caller still sees it.
     */
    protected function handleAndLog(
        NadotaRequest $request,
        ActionInterface $action,
        Collection $models,
        $resource
    ): mixed {
        try {
            $result = $action->handle($models, $request);
        } catch (\Throwable $e) {
            $this->logActionExecution($request, $action, $models, $resource, 'failed', ActionEvent::describeError($e));

            throw $e;
        }

        $this->logActionExecution($request, $action, $models, $resource);

        return $result;
    }

    /**
     * Log the action execution: one event per model, or a single event without
     * a model when a standalone action runs with none selected.
     */
    protected function logActionExecution(
        NadotaRequest $request,
        ActionInterface $action,
        Collection $models,
        $resource,
        string $status = 'finished',
        ?string $exception = null
    ): void {
        // Same switch the CRUD services honour (TracksActionEvents::shouldTrackActions())
        if (!config('nadota.action_events.enabled', true)) {
            return;
        }

        $targets = $models->isEmpty() ? [null] : $models;

        foreach ($targets as $model) {
            $this->actionEventService->logAction(
                action: 'action:' . $action::getKey(),
                model: $model,
                resource: $resource,
                request: $request,
                fields: $request->only(array_keys($request->all())),
                metadata: [
                    'status' => $status,
                    'exception' => $exception,
                ]
            );
        }
    }

    /**
     * Execute an action in batches for large datasets. Not wired to a route: an entry point
     * for app controllers or jobs. The fields are validated once, before the first batch;
     * selectedModels() stays empty (the records are loaded batch by batch).
     */
    public function executeBatched(
        NadotaRequest $request,
        ActionInterface $action,
        array $modelIds,
        int $batchSize = 100
    ): ActionResponse {
        $resource = $request->getResource();

        $this->validateFields($request, $action);

        $chunks = array_chunk($modelIds, $batchSize);
        $processedCount = 0;
        $lastResult = null;

        foreach ($chunks as $chunkIds) {
            $models = $this->getModels($request, $chunkIds, $resource->usesSoftDeletes());
            $authorizedModels = $this->filterAuthorizedModels($request, $action, $models);

            if ($authorizedModels->isNotEmpty()) {
                $lastResult = $this->handleAndLog($request, $action, $authorizedModels, $resource);
                $processedCount += $authorizedModels->count();
            }
        }

        if ($lastResult instanceof ActionResponse) {
            return $lastResult;
        }

        return ActionResponse::message("Action executed on {$processedCount} resources.");
    }
}
