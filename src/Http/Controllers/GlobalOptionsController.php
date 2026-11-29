<?php

namespace SchoolAid\Nadota\Http\Controllers;

use SchoolAid\Nadota\Http\Criteria\FilterCriteria;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controller;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;
use SchoolAid\Nadota\ResourceManager;

class GlobalOptionsController extends Controller
{
    /**
     * Return all registered resources with their filter configuration.
     * This endpoint is public (no auth required).
     */
    public function index(Request $request): JsonResponse
    {
        $resources = ResourceManager::getResources();

        $nadotaRequest = app(NadotaRequest::class);

        $result = [];

        foreach ($resources as $key => $resource) {
            $resourceInstance = new $resource['class'];

            if (!$resourceInstance->isAvailableInGlobalOptions()) {
                continue;
            }

            // Field filters then resource filters, with the keys the index uses (key + label only)
            $filters = collect(FilterCriteria::filtersFor($resourceInstance, $nadotaRequest))
                ->map(fn($filter) => [
                    'key' => $filter->key(),
                    'label' => $filter->name(),
                ])
                ->values()
                ->toArray();

            $result[] = [
                'key' => $key,
                'filters' => $filters,
            ];
        }

        return response()->json($result);
    }
}
