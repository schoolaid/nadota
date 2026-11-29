<?php

namespace SchoolAid\Nadota\Http\Criteria;

use Illuminate\Validation\ValidationException;
use SchoolAid\Nadota\Http\Filters\Filter;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;

class FilterCriteria
{
    protected array $filterValues;

    /**
     * @param array $filters filter values keyed by filter key (see normalize())
     */
    public function __construct(array $filters)
    {
        $this->filterValues = $filters;
    }

    /**
     * Every filter a resource offers: the filters of its filterable fields the request may see
     * on the index or on the detail view (a to-many relation hidden from the index counts, a
     * field showWhen()/hideWhen() hides from this user does not: filtering on it would reveal its
     * values), then the filters declared by the resource, with unique keys.
     *
     * GET /filters, GET /config, the index and the relation listings all use this one set, so
     * every listed filter is also applied.
     *
     * @param \SchoolAid\Nadota\Resource $resource
     * @return array<int, Filter>
     */
    public static function filtersFor($resource, NadotaRequest $request): array
    {
        $fieldFilters = $resource->flattenFieldsVisibleForAny($request, ['isShowOnIndex', 'isShowOnDetail'])
            ->filter(fn ($field) => $field->isFilterable())
            ->flatMap(fn ($field) => $field->filters())
            ->all();

        return static::uniqueKeys(array_merge($fieldFilters, $resource->filters($request)));
    }

    /**
     * Give every filter its own key and its own request keys.
     *
     * Filters keep their key in declaration order: the first one to claim a key (or a request
     * key such as age_from) keeps it, and a later filter that would share it is renamed
     * {key}_2, {key}_3… A range filter renamed only because its key was taken keeps its flat
     * _from/_to request keys when nobody else listens on them.
     *
     * @param array<int, Filter> $filters
     * @return array<int, Filter>
     */
    public static function uniqueKeys(array $filters): array
    {
        $taken = [];

        foreach ($filters as $filter) {
            if (static::collides($filter, $taken)) {
                $requestKeys = $filter->getFilterKeys();
                $keepRangeKeys = $filter->isRange()
                    && isset($requestKeys['from'], $requestKeys['to'])
                    && !array_intersect([$requestKeys['from'], $requestKeys['to']], $taken)
                    && str_ends_with($requestKeys['from'], '_from');
                $base = $filter->key();

                for ($n = 2; $n < 100; $n++) {
                    $filter->withKey("{$base}_{$n}");

                    if ($keepRangeKeys) {
                        $filter->withRangeKeys(substr($requestKeys['from'], 0, -strlen('_from')));
                    }

                    // A subclass that overrides key() cannot be renamed: leave it as it is.
                    if ($filter->key() === $base || !static::collides($filter, $taken)) {
                        break;
                    }
                }
            }

            $taken[] = $filter->key();
            foreach ($filter->getFilterKeys() as $requestKey) {
                if (is_string($requestKey)) {
                    $taken[] = $requestKey;
                }
            }
        }

        return array_values($filters);
    }

    protected static function collides(Filter $filter, array $taken): bool
    {
        if (in_array($filter->key(), $taken, true)) {
            return true;
        }

        $requestKeys = array_filter($filter->getFilterKeys(), 'is_string');

        return (bool) array_intersect($requestKeys, $taken);
    }

    /**
     * The raw filters[...] parameter of the request.
     *
     * A missing or empty parameter means no filters. Anything else that is not an array
     * (?filters=abc) is answered with 422.
     *
     * @throws ValidationException
     */
    public static function requestValues(NadotaRequest $request): array
    {
        $values = $request->get('filters');

        if ($values === null || $values === '') {
            return [];
        }

        if (!is_array($values)) {
            throw ValidationException::withMessages([
                'filters' => 'The filters parameter must be an array: filters[key]=value.',
            ]);
        }

        return $values;
    }

    /**
     * Turn the request values into one value per filter key.
     *
     * A single-value filter reads filters[{key}]. A range filter reads its flat
     * filters[{key}_from] / filters[{key}_to] keys (see Filter::getFilterKeys()) or the nested
     * filters[{key}][from] / filters[{key}][to] form, and receives ['start' => …, 'end' => …].
     *
     * @param array<int, Filter> $filters
     */
    public static function normalize(array $requestFilters, array $filters): array
    {
        $normalized = [];

        foreach ($filters as $filter) {
            $key = $filter->key();
            $filterKeys = $filter->getFilterKeys();

            if ($filter->isRange() && isset($filterKeys['from'], $filterKeys['to'])) {
                $nested = $requestFilters[$key] ?? null;
                $nested = is_array($nested) ? $nested : [];

                $from = $requestFilters[$filterKeys['from']] ?? $nested['from'] ?? null;
                $to = $requestFilters[$filterKeys['to']] ?? $nested['to'] ?? null;

                if ($from !== null || $to !== null) {
                    $normalized[$key] = ['start' => $from, 'end' => $to];
                }
            } elseif (isset($requestFilters[$key])) {
                $normalized[$key] = $requestFilters[$key];
            }
        }

        return $normalized;
    }

    /**
     * Apply each value to the filter with its key.
     *
     * @param array<int, Filter> $filters
     */
    public function apply(NadotaRequest $request, $query, $filters)
    {
        $byKey = [];
        foreach ($filters as $filter) {
            $byKey[$filter->key()] ??= $filter;
        }

        foreach ($this->filterValues as $filterName => $value) {
            $filter = $byKey[$filterName] ?? null;

            if ($filter && $value !== null) {
                $query = $filter->apply($request, $query, $value);
            }
        }

        return $query;
    }
}
