<?php

namespace SchoolAid\Nadota\Http\Services\Pipes;

use Closure;
use SchoolAid\Nadota\Http\Criteria\FilterCriteria;
use SchoolAid\Nadota\Http\DataTransferObjects\IndexRequestDTO;

class ApplyFiltersPipe
{
    public function handle(IndexRequestDTO $data, Closure $next)
    {
        // The same set GET /filters lists: every filterable field, shown on the index or not.
        $filters = FilterCriteria::filtersFor($data->resource, $data->request);

        $values = FilterCriteria::normalize(FilterCriteria::requestValues($data->request), $filters);

        (new FilterCriteria($values))->apply($data->request, $data->query, $filters);

        return $next($data);
    }
}
