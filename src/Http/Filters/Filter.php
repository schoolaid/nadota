<?php

namespace SchoolAid\Nadota\Http\Filters;

use SchoolAid\Nadota\Contracts\FilterInterface;
use SchoolAid\Nadota\Http\Fields\Enums\FieldType;
use SchoolAid\Nadota\Http\Helpers\Helpers;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;

abstract class Filter implements FilterInterface
{
    use \SchoolAid\Nadota\Http\Traits\Makeable;
    public string $name = 'Filter';
    public string $type = 'text';
    public string $component = 'select-filter';
    protected string $field;
    protected string $id;
    public string $key;

    /**
     * A key set with withKey(), which replaces the field-derived one.
     */
    protected ?string $customKey = null;

    /**
     * The prefix of a range filter's {prefix}_from / {prefix}_to request keys, when pinned
     * with withRangeKeys().
     */
    protected ?string $rangeKeyPrefix = null;

    public function __construct(?string $name = null, ?string $field = null, ?string $type = null, ?string $component =  null, $id = null)
    {
        if ($name) {
            $this->name = $name;
        }

        if ($field) {
            $this->field = $field;
        }

        if ($type) {
            $this->type = $type;
        }

        if($component){
            $this->component = $component;
        }else{
            $this->component = 'Filter' . ucfirst($this->type);
        }

        if($id){
            $this->id = $id;
        }else{
            $this->id = Helpers::slug($this->name);
        }

        
        $this->key = $this->key();
    }
    abstract public function apply(NadotaRequest $request, $query, $value);

    public function resources(NadotaRequest $request): array
    {
        return [];
    }

    public function id(): string
    {
        return $this->id;
    }

    public function component(): string
    {
        return $this->component;
    }

    public function name(): string
    {
        return $this->name;
    }

    public function key(): string
    {
        return $this->customKey ?? $this->field ?? str_replace(' ', '', strtolower($this->name));
    }

    /**
     * Give the filter its own key instead of the field-derived one. The key identifies the
     * filter in GET /filters and is the request key of a single-value filter
     * (filters[{key}]=…) and of the nested range form (filters[{key}][from]=…). A range
     * filter also moves its flat {key}_from / {key}_to keys, unless withRangeKeys() pinned them.
     *
     * FilterCriteria::uniqueKeys() calls it when two filters of a resource would share a key.
     */
    public function withKey(string $key): static
    {
        $this->customKey = $key;
        $this->key = $key;

        return $this;
    }

    /**
     * Pin the flat request keys of a range filter to {prefix}_from / {prefix}_to.
     */
    public function withRangeKeys(string $prefix): static
    {
        $this->rangeKeyPrefix = $prefix;

        return $this;
    }

    /**
     * The flat request keys of a range filter: {field}_from / {field}_to by default.
     */
    protected function rangeFilterKeys(): array
    {
        $prefix = $this->rangeKeyPrefix ?? $this->customKey ?? $this->field ?? $this->key();

        return [
            'from' => "{$prefix}_from",
            'to' => "{$prefix}_to",
        ];
    }

    /**
     * Whether a value means "no filter": null, '' or an empty array. 0 and '0' are values.
     */
    protected function isBlank(mixed $value): bool
    {
        return $value === null || $value === '' || $value === [];
    }

    /**
     * The [start, end] bounds of a range value (['start' => …, 'end' => …] or [start, end]).
     * A blank or non-scalar bound is null.
     */
    protected function rangeBounds(array $value): array
    {
        $start = $value['start'] ?? $value[0] ?? null;
        $end = $value['end'] ?? $value[1] ?? null;

        return [
            is_scalar($start) && !$this->isBlank($start) ? $start : null,
            is_scalar($end) && !$this->isBlank($end) ? $end : null,
        ];
    }

    /**
     * The scalar, non-blank values of a list sent to a single-value filter.
     */
    protected function listValues(array $value): array
    {
        return array_values(array_filter($value, fn ($item) => is_scalar($item) && !$this->isBlank($item)));
    }

    public function default(): string
    {
        return '';
    }

    public function props(): array
    {
        return [];
    }

    /**
     * Get the filter keys for this filter.
     * Override in subclasses for range filters.
     */
    public function getFilterKeys(): array
    {
        return [
            'value' => $this->key(),
        ];
    }

    /**
     * Check if this filter is a range filter.
     */
    public function isRange(): bool
    {
        return false;
    }

    public function toArray($request): array
    {
        return [
            'key' => $this->key(),
            'label' => $this->name(),
            'component' => $this->component(),
            'type' => $this->type,
            'options' => collect($this->resources($request))->map(function ($value, $label) {
                // Already in {value, label} format — pass through untouched.
                // Handles output from Select::getOptions() / formatOptions().
                if (is_array($value) && array_key_exists('value', $value) && array_key_exists('label', $value)) {
                    return $value;
                }
                // Object array with extra keys — add label from the collection key
                if (is_array($value)) {
                    return array_merge($value, ['label' => $label]);
                }
                // Simple [display_label => db_value] format (e.g. BooleanFilter: ['Sí' => true])
                return ['label' => $label ?? $value, 'value' => $value];
            })->values()->all(),
            'value' => $this->default(),
            'props' => $this->props(),
            'isRange' => $this->isRange(),
            'filterKeys' => $this->getFilterKeys(),
        ];
    }
}
