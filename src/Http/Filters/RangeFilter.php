<?php

namespace SchoolAid\Nadota\Http\Filters;

use SchoolAid\Nadota\Http\Requests\NadotaRequest;

class RangeFilter extends Filter
{
    public function apply(NadotaRequest $request, $query, $value)
    {
        if (!is_array($value)) {
            return $query;
        }

        [$start, $end] = $this->rangeBounds($value);

        if ($start !== null) {
            $query->where($this->field, '>=', $start);
        }

        if ($end !== null) {
            $query->where($this->field, '<=', $end);
        }

        return $query;
    }

    public function isRange(): bool
    {
        return true;
    }

    public function getFilterKeys(): array
    {
        return $this->rangeFilterKeys();
    }
}
