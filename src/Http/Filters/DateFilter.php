<?php

namespace SchoolAid\Nadota\Http\Filters;

use SchoolAid\Nadota\Http\Fields\Enums\FieldType;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;

class DateFilter extends Filter
{
    protected bool $isRange = false;

    public function __construct(?string $name = null, ?string $field = null, ?string $type = null, ?string $component = null, $id = null, bool $isRange = false)
    {
        $this->isRange = $isRange;
        $componentName = $isRange ? 'FilterDateRange' : 'FilterDate';
        parent::__construct($name, $field, $type ?? 'date', $component ?? $componentName, $id);
    }

    public function range(bool $isRange = true): static
    {
        $this->isRange = $isRange;
        $this->component = $isRange ? 'FilterDateRange' : 'FilterDate';
        return $this;
    }

    public function apply(NadotaRequest $request, $query, $value)
    {
        if ($this->isRange && is_array($value)) {
            [$start, $end] = $this->rangeBounds($value);

            if ($this->type === FieldType::TIME->value) {
                if ($start !== null) {
                    $query->whereTime($this->field, '>=', $this->normalizeTime($start));
                }
                if ($end !== null) {
                    $query->whereTime($this->field, '<=', $this->normalizeTime($end));
                }

                return $query;
            }

            if ($start !== null) {
                $query->where($this->field, '>=', $start);
            }

            if ($end !== null) {
                // A bare date includes the whole day: "to 2024-01-31" keeps 2024-01-31 10:00.
                $nextDay = $this->dayAfter((string) $end);
                $nextDay !== null
                    ? $query->where($this->field, '<', $nextDay)
                    : $query->where($this->field, '<=', $end);
            }

            return $query;
        }

        // Single date (or time) filter
        if (!is_scalar($value) || $value === false || $this->isBlank($value)) {
            return $query;
        }

        if ($this->type === FieldType::TIME->value) {
            return $query->whereTime($this->field, '=', $this->normalizeTime($value));
        }

        return $query->whereDate($this->field, $value);
    }

    /**
     * The day after a Y-m-d date, or null when the bound is not a bare date.
     */
    protected function dayAfter(string $date): ?string
    {
        $day = \DateTimeImmutable::createFromFormat('!Y-m-d', $date);

        if (!$day || $day->format('Y-m-d') !== $date) {
            return null;
        }

        return $day->modify('+1 day')->format('Y-m-d');
    }

    /**
     * "10:00" → "10:00:00", so it compares with the H:i:s that whereTime() reads.
     */
    protected function normalizeTime(mixed $time): string
    {
        $time = (string) $time;

        return preg_match('/^\d{1,2}:\d{2}$/', $time) ? "{$time}:00" : $time;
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

