<?php

namespace SchoolAid\Nadota\Http\Filters;

use Closure;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;

/**
 * Filter for Count fields: compares the number of related rows with has(), because the
 * {relation}_count alias only exists in the SELECT list of withCount().
 */
class CountFilter extends NumberFilter
{
    protected string $relation;

    protected ?Closure $constraint = null;

    public function __construct(string $name, string $field, string $relation, ?Closure $constraint = null, bool $isRange = false)
    {
        parent::__construct($name, $field, 'number', null, null, $isRange);

        $this->relation = $relation;
        $this->constraint = $constraint;
    }

    public function apply(NadotaRequest $request, $query, $value)
    {
        if ($this->isRange && is_array($value)) {
            [$start, $end] = $this->rangeBounds($value);

            if (is_numeric($start)) {
                $query->has($this->relation, '>=', (int) $start, 'and', $this->constraint);
            }

            if (is_numeric($end)) {
                $query->has($this->relation, '<=', (int) $end, 'and', $this->constraint);
            }

            return $query;
        }

        $counts = array_values(array_filter(is_array($value) ? $value : [$value], 'is_numeric'));

        if ($counts === []) {
            return $query;
        }

        // Several counts match any of them
        return $query->where(function ($query) use ($counts) {
            foreach ($counts as $count) {
                $query->has($this->relation, '=', (int) $count, 'or', $this->constraint);
            }
        });
    }

    public function getRelation(): string
    {
        return $this->relation;
    }
}
