<?php

namespace SchoolAid\Nadota\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Routing\Controller;
use Illuminate\Support\Facades\App;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;
use SchoolAid\Nadota\Http\Services\FieldOptionsService;

class FieldOptionsController extends Controller
{
    public function __construct(
        protected FieldOptionsService $fieldOptionsService,
        NadotaRequest $request
    ) {
        if (!App::runningInConsole()) {
            $request->validateResource();
        }
    }

    /**
     * Get options for a specific field.
     *
     * Authorized when viewAny or viewOptions allows it; a policy without viewOptions() decides by viewAny.
     *
     * @param NadotaRequest $request
     * @param string $resourceKey
     * @param string $fieldName
     * @return JsonResponse
     */
    public function index(NadotaRequest $request, string $resourceKey, string $fieldName): JsonResponse
    {
        $this->authorizeOptions($request);

        $options = $this->fieldOptionsService->getFieldOptions(
            $request,
            $resourceKey,
            $fieldName
        );

        return $this->optionsResponse($options);
    }

    /**
     * Get paginated options for a specific field.
     *
     * Authorized when viewAny or viewOptions allows it; a policy without viewOptions() decides by viewAny.
     *
     * @param NadotaRequest $request
     * @param string $resourceKey
     * @param string $fieldName
     * @return JsonResponse
     */
    public function paginated(NadotaRequest $request, string $resourceKey, string $fieldName): JsonResponse
    {
        $this->authorizeOptions($request);

        $options = $this->fieldOptionsService->getPaginatedOptions(
            $request,
            $resourceKey,
            $fieldName
        );

        return $this->optionsResponse($options);
    }

    /**
     * Get options for a specific morph type of morph field.
     *
     * Authorized when viewAny or viewOptions allows it; a policy without viewOptions() decides by viewAny.
     *
     * @param NadotaRequest $request
     * @param string $resourceKey
     * @param string $fieldName
     * @param string $morphType
     * @return JsonResponse
     */
    public function morphOptions(
        NadotaRequest $request,
        string $resourceKey,
        string $fieldName,
        string $morphType
    ): JsonResponse {
        $this->authorizeOptions($request);

        $options = $this->fieldOptionsService->getFieldOptions(
            $request,
            $resourceKey,
            $fieldName,
            ['morphType' => $morphType]
        );

        return $this->optionsResponse($options);
    }

    /**
     * The options payload; 404 when the field (or resource) does not exist, like the
     * attachment endpoints. The body keeps its {success: false, message} shape.
     */
    protected function optionsResponse(array $options): JsonResponse
    {
        $notFound = ($options['success'] ?? true) === false
            && in_array($options['message'] ?? null, ['Field not found', 'Resource not found'], true);

        return response()->json($options, $notFound ? 404 : 200);
    }

    /**
     * Authorize options access.
     *
     * Checks viewAny first, falls back to viewOptions if viewAny is denied.
     * A policy without viewOptions() decides by viewAny (ResourceAuthorizationService).
     *
     * Authorized against the resource that owns the field, not the related one: picking a grade
     * for a student does not require browsing grades. The related resource's getQuery() and
     * optionsQuery() still limit what is offered (OPS-024).
     */
    protected function authorizeOptions(NadotaRequest $request): void
    {
        $resource = $request->getResource();

        if (!$resource->authorizedTo($request, 'viewAny') && !$resource->authorizedTo($request, 'viewOptions')) {
            abort(403);
        }
    }
}