<?php

namespace SchoolAid\Nadota\Http\Controllers;

use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Routing\Controller;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\App;
use Illuminate\Validation\ValidationException;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;
use SchoolAid\Nadota\Http\Services\ActionExecutionService;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class ActionController extends Controller
{
    /**
     * Message sent to the client when an action fails and app.debug is off: a translation key,
     * passed through __(). The package text is nadota::actions.failed (lang/{en,es}/actions.php);
     * an application changes it in lang/vendor/nadota/{locale}/actions.php, or overrides this
     * constant in a controller it binds over this one.
     */
    public const FAILURE_MESSAGE = 'nadota::actions.failed';

    /**
     * Exceptions that already carry the response they should produce (status code and
     * body); they are rethrown instead of being turned into a 500.
     */
    protected const PASSTHROUGH_EXCEPTIONS = [
        ValidationException::class,
        HttpExceptionInterface::class,
        HttpResponseException::class,
        AuthorizationException::class,
        AuthenticationException::class,
        ModelNotFoundException::class,
    ];

    protected ActionExecutionService $actionService;

    public function __construct(NadotaRequest $request, ActionExecutionService $actionService)
    {
        $this->actionService = $actionService;

        if (!App::runningInConsole()) {
            $request->validateResource();
        }
    }

    /**
     * Get all available actions for a resource.
     *
     * `resources[]` (optional) names the records the actions will run on: each action's
     * fields() can then read them through selectedModels() / selectedModel().
     */
    public function index(NadotaRequest $request): JsonResponse
    {
        $request->authorized('viewAny');

        $resource = $request->getResource();
        $context = $request->input('context', 'index'); // 'index' or 'detail'
        $models = $this->selectedModels($request);

        $actions = collect($resource->actions($request))
            ->filter(function ($action) use ($context) {
                if ($context === 'detail') {
                    return $action->showOnDetail();
                }
                return $action->showOnIndex();
            })
            ->each(fn ($action) => $this->actionService->selectModels($action, $models))
            ->map(fn($action) => $action->toArray($request))
            ->values()
            ->toArray();

        return response()->json([
            'actions' => $actions,
        ]);
    }

    /**
     * Get the fields for a specific action, for the records named in `resources[]` (optional).
     */
    public function fields(NadotaRequest $request, string $resourceKey, string $actionKey): JsonResponse
    {
        $request->authorized('viewAny');

        $action = $this->actionService->findAction($request, $actionKey);

        if (!$action) {
            return response()->json([
                'message' => 'Action not found.',
            ], 404);
        }

        $this->actionService->selectModels($action, $this->selectedModels($request));

        $fields = collect($action->fields($request))
            ->map(fn($field) => $field->toArray($request))
            ->values()
            ->toArray();

        return response()->json([
            'fields' => $fields,
        ]);
    }

    /**
     * Execute an action on selected resources.
     */
    public function execute(NadotaRequest $request, string $resourceKey,  string $actionKey): JsonResponse
    {
        $request->authorized('viewAny');

        $action = $this->actionService->findAction($request, $actionKey);

        if (!$action) {
            return response()->json([
                'message' => 'Action not found.',
            ], 404);
        }

        // Get selected model IDs
        $modelIds = $this->validatedResourceIds($request);

        // Validate that models are provided unless the action is standalone
        if (empty($modelIds) && !$action->isStandalone()) {
            return response()->json([
                'message' => 'No resources selected.',
            ], 422);
        }

        try {
            $result = $this->actionService->execute($request, $action, $modelIds);

            return response()->json($result->toArray());
        } catch (\Throwable $e) {
            foreach (static::PASSTHROUGH_EXCEPTIONS as $class) {
                if ($e instanceof $class) {
                    throw $e;
                }
            }

            // The detail stays in the log and in the failed action event (a database error, without its SQL)
            report($e);

            return response()->json([
                'type' => 'danger',
                'message' => config('app.debug') ? $e->getMessage() : __(static::FAILURE_MESSAGE),
            ], 500);
        }
    }

    /**
     * The `resources` input as a list of ids (422 when it is not a list of scalars).
     *
     * @return array<int, int|string>
     */
    protected function validatedResourceIds(NadotaRequest $request): array
    {
        $request->validate([
            'resources' => ['nullable', 'array'],
            'resources.*' => ['required', function (string $attribute, mixed $value, \Closure $fail) {
                if (!is_string($value) && !is_int($value)) {
                    $fail('Each selected resource must be an id.');
                }
            }],
        ]);

        return array_values($request->input('resources') ?? []);
    }

    /**
     * The records named in `resources[]`, loaded and authorized for the action fields.
     */
    protected function selectedModels(NadotaRequest $request): Collection
    {
        $modelIds = $this->validatedResourceIds($request);

        return empty($modelIds) ? collect() : $this->actionService->resolveSelectedModels($request, $modelIds);
    }
}
