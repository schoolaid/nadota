<?php

namespace SchoolAid\Nadota\Http\Filters;

use SchoolAid\Nadota\Http\Requests\NadotaRequest;

class SelectFilter extends Filter
{
    protected array $options = [];
    protected bool $translateLabels = false;
    protected bool $matchJsonArray = false;

    public function __construct(?string $name = null, ?string $field = null, ?string $type = null, ?string $component = null, $id = null)
    {
        parent::__construct($name, $field, $type ?? 'select', $component ?? 'FilterSelect', $id);
    }

    /**
     * The options shown to the user: a [label => value] map, or a list of
     * ['value' => …, 'label' => …] items (the orientation Select::options() uses is the list
     * form, not the map: a [value => label] map comes out with label and value swapped).
     */
    public function options(array $options): static
    {
        $this->options = $options;
        return $this;
    }

    /**
     * Set whether the frontend should translate option labels.
     * Default is false for filters.
     */
    public function translateLabels(bool $translate = true): static
    {
        $this->translateLabels = $translate;
        return $this;
    }

    /**
     * Enable label translation on the frontend.
     */
    public function withTranslation(): static
    {
        return $this->translateLabels(true);
    }

    /**
     * Match values inside a JSON array column (CheckboxList) instead of comparing the column.
     */
    public function matchJsonArray(bool $match = true): static
    {
        $this->matchJsonArray = $match;
        return $this;
    }

    public function apply(NadotaRequest $request, $query, $value)
    {
        $values = array_values(array_filter(
            is_array($value) ? $value : [$value],
            fn ($item) => is_scalar($item) && !$this->isBlank($item)
        ));

        // Nothing selected (an empty multi-select included) means no filter.
        if ($values === []) {
            return $query;
        }

        if ($this->matchJsonArray) {
            return $query->where(function ($query) use ($values) {
                foreach ($values as $item) {
                    $query->orWhereJsonContains($this->field, $item);
                }
            });
        }

        if (is_array($value)) {
            return $query->whereIn($this->field, $values);
        }

        return $query->where($this->field, $values[0]);
    }

    public function resources(NadotaRequest $request): array
    {
        return $this->options;
    }

    public function props(): array
    {
        return array_merge(parent::props(), [
            'translateLabels' => $this->translateLabels,
        ]);
    }
}

