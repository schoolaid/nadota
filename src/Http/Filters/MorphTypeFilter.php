<?php

namespace SchoolAid\Nadota\Http\Filters;

use Illuminate\Database\Eloquent\Model;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;

/**
 * Filter for MorphTo type field: converts the alias the user picks into the value Eloquent
 * stores in the type column, the model's getMorphClass() (its morph-map alias, or the class
 * name when no morph map is registered).
 */
class MorphTypeFilter extends SelectFilter
{
    /**
     * Morph types mapping [alias => model class or config]
     */
    protected array $morphTypes = [];

    /**
     * Set the morph types mapping
     */
    public function morphTypes(array $morphTypes): static
    {
        $this->morphTypes = $morphTypes;
        return $this;
    }

    /**
     * Apply the filter, converting alias to model class
     */
    public function apply(NadotaRequest $request, $query, $value)
    {
        if (is_array($value)) {
            $types = array_values(array_filter(array_map(
                fn ($alias) => is_scalar($alias) ? $this->resolveModelClass((string) $alias) : null,
                $value
            )));

            return $types === [] ? $query : $query->whereIn($this->field, $types);
        }

        $type = is_scalar($value) ? $this->resolveModelClass((string) $value) : null;

        // If we can't resolve, don't filter
        return $type ? $query->where($this->field, $type) : $query;
    }

    /**
     * Resolve a single alias to the morph class stored in the type column
     */
    protected function resolveModelClass(string $alias): ?string
    {
        return static::morphClassFor($this->morphTypes[$alias] ?? null);
    }

    /**
     * The stored morph type of a morph-type config (a model class, or ['model' => class]).
     */
    public static function morphClassFor(mixed $config): ?string
    {
        $modelClass = is_array($config) ? ($config['model'] ?? null) : $config;

        if (!is_string($modelClass) || $modelClass === '') {
            return null;
        }

        if (is_subclass_of($modelClass, Model::class)) {
            return (new $modelClass())->getMorphClass();
        }

        return $modelClass;
    }
}
