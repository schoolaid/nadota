<?php
namespace SchoolAid\Nadota\Http\Controllers;

use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Routing\Controller;
use Illuminate\Support\Facades\App;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;
use SchoolAid\Nadota\Http\Resources\Filters\FilterResource;
use SchoolAid\Nadota\Http\Resources\Index\FieldResource;
use SchoolAid\Nadota\Http\Resources\InfoResource;

class ResourceIndexController extends Controller
{
    public function __construct(NadotaRequest $request)
    {
        if (! App::runningInConsole()) {
            $request->validateResource();
        }
    }

    /**
     * @param NadotaRequest $request
     * @return InfoResource
     */
    public function info(NadotaRequest $request): InfoResource
    {
        $request->authorized('viewAny');
        $resource            = $request->getResource();
        $resource->canCreate = $resource->authorizedTo($request, 'create');

        return (new InfoResource($resource))->withAdditionalData([
            'export' => $resource->getExportConfig($request),
        ]);
    }

    /**
     * @param NadotaRequest $request
     * @return AnonymousResourceCollection
     */
    public function fields(NadotaRequest $request): AnonymousResourceCollection
    {
        $request->authorized('viewAny');
        $resource = $request->getResource();

        $fields = $resource->flattenFields($request)
            ->filter(fn($field) => $field->isShowOnIndex($request))
            ->map(fn($field) => $field->toArray($request, null, $resource));

        return FieldResource::collection($fields);
    }

    /**
     * @param NadotaRequest $request
     * @return AnonymousResourceCollection
     */
    public function filters(NadotaRequest $request): AnonymousResourceCollection
    {
        $request->authorized('viewAny');
        $resource = $request->getResource();

        $filters = array_merge(
            $this->getFieldFilters($resource->flattenFields($request), $request),
            $this->getResourceFilters($resource, $request)
        );

        return FilterResource::collection($filters);
    }

    /**
     * @param \Illuminate\Support\Collection $fields
     * @param NadotaRequest $request
     * @return array
     */
    private function getFieldFilters($fields, NadotaRequest $request): array
    {
        return $fields
            ->filter(fn($field) => $field->isFilterable())
            ->flatMap(fn($field) => $field->filters())
            ->map(fn($filter) => $filter->toArray($request))
            ->toArray();
    }

    /**
     * @param mixed $resource
     * @param NadotaRequest $request
     * @return array
     */
    private function getResourceFilters(mixed $resource, NadotaRequest $request): array
    {
        return collect($resource->filters($request))
            ->map(fn($filter) => $filter->toArray($request))
            ->toArray();
    }

    /**
     * Get all configuration for a resource in a single request
     * Combines: info, fields, filters, and actions
     */
    public function config(NadotaRequest $request): array
    {
        $request->authorized('viewAny');
        $resource = $request->getResource();
        $resource->canCreate = $resource->authorizedTo($request, 'create');

        // Get flattened fields (sections are not used in index)
        $flatFields = $resource->flattenFields($request);

        // Get fields for index
        $fields = $flatFields
            ->filter(fn($field) => $field->isShowOnIndex($request))
            ->map(fn($field) => $field->toArray($request, null, $resource))
            ->values()
            ->toArray();

        // Get filters
        $filters = array_merge(
            $this->getFieldFilters($flatFields, $request),
            $this->getResourceFilters($resource, $request)
        );

        // Get actions (only those visible on index)
        $actions = collect($resource->actions($request))
            ->filter(fn($action) => $action->showOnIndex())
            ->map(fn($action) => $action->toArray($request))
            ->values()
            ->toArray();

        return [
            'resource' => $resource->toInfoArray($request),
            'fields' => $fields,
            'filters' => $filters,
            'actions' => $actions,
            'sections' => [
                'detail' => $resource->getSectionsLayout($request, 'detail'),
                'create' => $resource->getSectionsLayout($request, 'create'),
                'update' => $resource->getSectionsLayout($request, 'update'),
            ],
            'export' => $resource->getExportConfig($request),
        ];
    }

    /**
     * TODO: New service
     * @param mixed $resource
     * @param NadotaRequest $request
     * @return array
     */
    public function compact(NadotaRequest $request)
    {
        $request->authorized('viewAny');
        $resource = $request->getResource();

        // The same base query as the index: getQuery() (tenant/ownership scoping) then queryIndex()
        $query = $resource->queryIndex($request, $resource->getQuery($request));
        $keyName = $query->getModel()->getKeyName();

        // Selectable: the key and the columns the index itself selects (index-visible fields)
        $validFields = array_merge([$keyName], $resource->fieldsForIndex($request)
                ->filter(fn($field) => $field->isAppliedInIndexQuery())
                ->flatMap(fn($field) => $field->getColumnsForSelect($resource->model))
                ->filter(fn($column) => is_string($column) && $column !== '')
                ->toArray());
        $columns = array_values(array_intersect(explode(',', (string) $request->input('fields', '')), $validFields));

        // Never fall back to every column: without a valid requested column only the key is returned
        return $query->select($columns ?: [$keyName])->get();

    }
}
