<?php

namespace SchoolAid\Nadota\Http\Filters;

use SchoolAid\Nadota\Http\Requests\NadotaRequest;

class NumberFilter extends Filter
{
    protected bool $isRange = false;

    public function __construct(?string $name = null, ?string $field = null, ?string $type = null, ?string $component = null, $id = null, bool $isRange = false)
    {
        $this->isRange = $isRange;
        $componentName = $isRange ? 'FilterNumberRange' : 'FilterNumber';
        parent::__construct($name, $field, $type ?? 'number', $component ?? $componentName, $id);
    }

    public function range(bool $isRange = true): static
    {
        $this->isRange = $isRange;
        $this->component = $isRange ? 'FilterNumberRange' : 'FilterNumber';
        return $this;
    }

    public function apply(NadotaRequest $request, $query, $value)
    {
        if ($this->isRange && is_array($value)) {
            [$start, $end] = $this->rangeBounds($value);

            if ($start !== null) {
                $query->where($this->field, '>=', $start);
            }

            if ($end !== null) {
                $query->where($this->field, '<=', $end);
            }

            return $query;
        }

        // Exact mode: several values match any of them.
        if (is_array($value)) {
            $values = $this->listValues($value);

            return $values === [] ? $query : $query->whereIn($this->field, $values);
        }

        if (!$this->isBlank($value)) {
            return $query->where($this->field, $value);
        }

        return $query;
    }

    public function props(): array
    {
        return array_merge(parent::props(), [
            'isRange' => $this->isRange,
        ]);
    }

    public function isRange(): bool
    {
        return $this->isRange;
    }

    public function getFilterKeys(): array
    {
        if ($this->isRange) {
            return $this->rangeFilterKeys();
        }

        return parent::getFilterKeys();
    }
}

