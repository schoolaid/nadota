<?php

namespace SchoolAid\Nadota\Http\Filters;

use Closure;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;

class DynamicSelectFilter extends Filter
{
    protected ?string $endpoint = null;
    protected string $valueField = 'id';
    protected string $labelField = 'name';
    protected bool $multiple = false;
    protected bool $searchable = true;
    protected mixed $defaultValue = null;
    protected bool $applyToQuery = true;
    protected ?array $dependsOn = null;
    protected ?array $softDependsOn = null;
    protected ?array $filtersToSend = null;
    protected array|Closure|null $options = null;
    protected ?string $relation = null;
    protected ?string $resourceKey = null;
    protected bool $isMorphFilter = false;
    protected ?string $morphFieldName = null;

    public function __construct(
        ?string $name = null,
        ?string $field = null,
        ?string $type = null,
        ?string $component = null,
        $id = null
    ) {
        parent::__construct($name, $field, $type ?? 'dynamicSelect', $component ?? 'FilterDynamicSelect', $id);
    }

    /**
     * Set the API endpoint to fetch options dynamically
     */
    public function endpoint(string $endpoint): static
    {
        $this->endpoint = $endpoint;
        return $this;
    }

    /**
     * Set the field name for the value in options (default: 'id')
     */
    public function valueField(string $valueField): static
    {
        $this->valueField = $valueField;
        return $this;
    }

    /**
     * Set the field name for the label in options (default: 'name')
     */
    public function labelField(string $labelField): static
    {
        $this->labelField = $labelField;
        return $this;
    }

    /**
     * Set static options array or closure returning options
     */
    public function options(array|Closure $options): static
    {
        $this->options = $options;
        return $this;
    }

    /**
     * Enable multiple selections
     */
    public function multiple(bool $multiple = true): static
    {
        $this->multiple = $multiple;
        return $this;
    }

    /**
     * Enable searchable select
     */
    public function searchable(bool $searchable = true): static
    {
        $this->searchable = $searchable;
        return $this;
    }

    /**
     * Set default selected value(s)
     */
    public function withDefault(mixed $defaultValue): static
    {
        $this->defaultValue = $defaultValue;
        return $this;
    }

    /**
     * Set whether this filter should be applied to the final query
     */
    public function applyToQuery(bool $applyToQuery = true): static
    {
        $this->applyToQuery = $applyToQuery;
        return $this;
    }

    /**
     * Set hard dependencies - resets when parent changes
     */
    public function dependsOn(array $dependsOn): static
    {
        $this->dependsOn = $dependsOn;
        return $this;
    }

    /**
     * Set soft dependencies - re-filters but keeps value if valid
     */
    public function softDependsOn(array $softDependsOn): static
    {
        $this->softDependsOn = $softDependsOn;
        return $this;
    }

    /**
     * Set filter keys to send when fetching options from endpoint
     */
    public function filtersToSend(array $filtersToSend): static
    {
        $this->filtersToSend = $filtersToSend;
        return $this;
    }

    /**
     * Set relation path for whereHas (e.g., 'stop.route', 'student')
     */
    public function relation(string $relation): static
    {
        $this->relation = $relation;
        return $this;
    }

    /**
     * Set the resource key for building the endpoint URL
     */
    public function resourceKey(string $resourceKey): static
    {
        $this->resourceKey = $resourceKey;
        return $this;
    }

    /**
     * Mark this filter as a morph filter
     *
     * @param string $fieldName The base field name (without _id) for the morph relation
     * @return static
     */
    public function asMorphFilter(string $fieldName): static
    {
        $this->isMorphFilter = true;
        $this->morphFieldName = $fieldName;
        return $this;
    }

    /**
     * Apply the filter to the query
     */
    public function apply(NadotaRequest $request, $query, $value)
    {
        // If this filter should not be applied to the query, return unchanged
        if (!$this->applyToQuery) {
            return $query;
        }

        // Several values match any of them; 0 and "0" are values, null / "" / [] are not.
        $values = is_array($value) ? $this->listValues($value) : null;

        if ($values === [] || (!is_array($value) && (!is_scalar($value) || $this->isBlank($value)))) {
            return $query;
        }

        // If a relation is specified, use whereHas with the related model's primary key
        if ($this->relation) {
            return $query->whereHas($this->relation, function ($q) use ($value, $values) {
                // Qualified: a pivot table with its own id would make a bare "id" ambiguous
                $relatedKeyName = $q->getModel()->getQualifiedKeyName();

                return $values !== null
                    ? $q->whereIn($relatedKeyName, $values)
                    : $q->where($relatedKeyName, $value);
            });
        }

        return $values !== null
            ? $query->whereIn($this->field, $values)
            : $query->where($this->field, $value);
    }

    /**
     * Get options for the filter
     */
    public function resources(NadotaRequest $request): array
    {
        // If static options are provided (not a closure), return them
        if (is_array($this->options)) {
            return $this->options;
        }

        // If options is a closure, execute it with current filter values
        if ($this->options instanceof Closure) {
            $filters = $request->get('filters', []);
            return call_user_func($this->options, $filters);
        }

        // No static options - will be fetched dynamically from endpoint
        return [];
    }

    /**
     * Get the endpoint URL for fetching options
     */
    protected function getEndpointUrl(NadotaRequest $request): ?string
    {
        // If endpoint is explicitly set, use it
        if ($this->endpoint) {
            return $this->endpoint;
        }

        // Build morph endpoint if this is a morph filter
        if ($this->isMorphFilter && $this->morphFieldName) {
            try {
                $resource = $request->getResource();
                if ($resource) {
                    $resourceKey = $resource::getKey();
                    $apiPrefix = config('nadota.api.prefix', 'nadota-api');
                    return "/{$apiPrefix}/{$resourceKey}/resource/field/{$this->morphFieldName}/morph-options/{morphType}";
                }
            } catch (\Exception $e) {
                // Resource not available
            }
        }

        $apiPrefix = config('nadota.api.prefix', 'nadota-api');

        // The records of another resource: its /options endpoint
        if ($this->resourceKey) {
            return "/{$apiPrefix}/{$this->resourceKey}/resource/options";
        }

        try {
            $resource = $request->getResource();
        } catch (\Exception $e) {
            $resource = null;
        }

        if (!$resource) {
            return null;
        }

        // A field of the current resource with this key (a BelongsTo filter): its options
        if ($this->resourceHasField($resource, $request)) {
            return "/{$apiPrefix}/{$resource::getKey()}/resource/field/{$this->field}/options";
        }

        // A resource-level filter through a relation: the /options of the related model's resource
        if ($this->relation && ($relatedKey = $this->relatedResourceKey($resource))) {
            return "/{$apiPrefix}/{$relatedKey}/resource/options";
        }

        // No endpoint would answer: the filter needs options() or endpoint()
        return null;
    }

    protected function resourceHasField($resource, NadotaRequest $request): bool
    {
        try {
            return $resource->flattenFields($request)->contains(fn ($field) => $field->key() === $this->field);
        } catch (\Throwable $e) {
            return false;
        }
    }

    /**
     * The key of the registered resource whose model is at the end of the relation path.
     */
    protected function relatedResourceKey($resource): ?string
    {
        try {
            $model = new ($resource->model);

            foreach (explode('.', $this->relation) as $relationName) {
                if (!method_exists($model, $relationName)) {
                    return null;
                }

                $relation = $model->{$relationName}();
                if (!$relation instanceof \Illuminate\Database\Eloquent\Relations\Relation) {
                    return null;
                }

                $model = $relation->getRelated();
            }

            foreach (\SchoolAid\Nadota\ResourceManager::getResources() as $key => $entry) {
                if (($entry['model'] ?? null) === get_class($model)) {
                    return (string) $key;
                }
            }
        } catch (\Throwable $e) {
            // Unknown relation or no resource registered for the model
        }

        return null;
    }

    /**
     * Get default value
     */
    public function default(): string
    {
        if ($this->defaultValue !== null) {
            if (is_array($this->defaultValue)) {
                return json_encode($this->defaultValue);
            }
            return (string) $this->defaultValue;
        }
        return parent::default();
    }

    /**
     * Get additional props for the filter
     */
    public function props(): array
    {
        $props = [
            'valueField' => $this->valueField,
            'labelField' => $this->labelField,
            'multiple' => $this->multiple,
            'searchable' => $this->searchable,
            'applyToQuery' => $this->applyToQuery,
        ];

        // Add endpoint if available (will be set in toArray with request)
        if ($this->endpoint) {
            $props['endpoint'] = $this->endpoint;
            // Check if endpoint has placeholder for morph type
            if (str_contains($this->endpoint, '{morphType}') || str_contains($this->endpoint, '/morph-options/')) {
                $props['isMorphEndpoint'] = true;
                $props['endpointTemplate'] = $this->endpoint;
            }
        }

        // If this is a morph filter, mark it accordingly
        // The actual endpoint will be built in toArray() but we need the flags here
        if ($this->isMorphFilter) {
            $props['isMorphEndpoint'] = true;
        }

        if ($this->dependsOn !== null) {
            $props['dependsOn'] = $this->dependsOn;
        }

        if ($this->softDependsOn !== null) {
            $props['softDependsOn'] = $this->softDependsOn;
        }

        if ($this->filtersToSend !== null) {
            $props['filtersToSend'] = $this->filtersToSend;
        }

        if ($this->relation !== null) {
            $props['relation'] = $this->relation;
        }

        return array_merge(parent::props(), $props);
    }

    /**
     * Convert filter to array for JSON response
     */
    public function toArray($request): array
    {
        $data = parent::toArray($request);

        // Add endpoint if available
        $endpoint = $this->getEndpointUrl($request);
        if ($endpoint) {
            $data['endpoint'] = $endpoint;
            // Also add to props for frontend
            $data['props']['endpoint'] = $endpoint;

            // If this is a morph endpoint, add the template
            if (str_contains($endpoint, '{morphType}') || str_contains($endpoint, '/morph-options/')) {
                $data['props']['isMorphEndpoint'] = true;
                $data['props']['endpointTemplate'] = $endpoint;
            }
        }

        return $data;
    }
}

