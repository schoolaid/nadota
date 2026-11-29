<?php

namespace SchoolAid\Nadota\Http\Fields\Traits;

use SchoolAid\Nadota\Contracts\ResourceInterface;
use SchoolAid\Nadota\Resource;

trait RelationshipTrait
{
    protected ?string $relation = null;
    protected ?string $displayAttribute = null;
    protected $displayCallback = null;
    protected bool $isRelationship = false;
    protected bool $applyInIndexQuery = true;
    protected bool $applyInShowQuery = true;
    protected ?string $relatedModel = null;
    protected ?string $relatedResource = null;

    /**
     * Custom scope callback for options query.
     */
    protected $optionsScopeCallback = null;

    /**
     * Limit for options endpoint. Null means no limit.
     */
    protected ?int $optionsLimit = null;

    /**
     * Whether optionsLimit has been explicitly set.
     */
    protected bool $optionsLimitSet = false;

    public function getAttributeForDisplay(): ?string
    {
        return $this->displayAttribute;
    }

    public function displayAttribute(string $attribute): static
    {
        $this->displayAttribute = $attribute;
        return $this;
    }

    /**
     * Set a custom callback to determine the display value.
     *
     * @param callable $callback
     * @return static
     */
    public function displayUsing(callable $callback): static
    {
        $this->displayCallback = $callback;
        return $this;
    }

    /**
     * Check if a display callback is set.
     *
     * @return bool
     */
    public function hasDisplayCallback(): bool
    {
        return $this->displayCallback !== null;
    }

    /**
     * Resolve the display value using callback or attribute.
     *
     * @param mixed $relatedModel
     * @return mixed
     */
    public function resolveDisplay(mixed $relatedModel): mixed
    {
        if ($this->hasDisplayCallback()) {
            return call_user_func($this->displayCallback, $relatedModel);
        }

        if ($this->displayAttribute) {
            return $relatedModel->{$this->displayAttribute};
        }

        return null;
    }

    public function model(string $relatedModel): static
    {
        $this->relatedModel = $relatedModel;
        $this->isRelationship = true;
        return $this;
    }

    public function resource(string $relatedResource): static
    {
        $this->relatedResource = $relatedResource;
        return $this;
    }

    public function relation(string $relation): static
    {
        $this->relation = $relation;
        return $this;
    }

    public function isRelationship(): bool
    {
        return $this->isRelationship;
    }

    public function getModel(): ?string
    {
        return $this->relatedModel;
    }

    public function getResource(): ?string
    {
        return $this->relatedResource ?? null;
    }

    public function getRelation(): ?string
    {
        return $this->relation;
    }

    /**
     * Whether the index query loads this field (columns, eager load) when it is shown on the
     * index. Pass false to leave it out: a relation is then lazy loaded per row.
     */
    public function applyInIndexQuery(bool $apply = true): static
    {
        $this->applyInIndexQuery = $apply;
        return $this;
    }

    /**
     * Whether the show/edit query loads this field. Pass false to leave it out.
     */
    public function applyInShowQuery(bool $apply = true): static
    {
        $this->applyInShowQuery = $apply;
        return $this;
    }

    public function isAppliedInIndexQuery(): bool
    {
        return $this->applyInIndexQuery;
    }

    public function isAppliedInShowQuery(): bool
    {
        return $this->applyInShowQuery;
    }

    protected function getOptionsUrl(?ResourceInterface $resource = null): ?string
    {
        if (!$resource) {
            return null;
        }

        $resourceKey = $resource::getKey();
        $fieldName = $this->key();
        $apiPrefix = config('nadota.api.prefix', 'nadota-api');

        return "/{$apiPrefix}/{$resourceKey}/resource/field/{$fieldName}/options";
    }

    /**
     * Set a custom scope callback for the options query.
     * The callback receives the query builder and should return it.
     *
     * @param callable $callback fn(Builder $query): Builder
     * @return static
     */
    public function optionsScope(callable $callback): static
    {
        $this->optionsScopeCallback = $callback;
        return $this;
    }

    /**
     * Get the options scope callback.
     *
     * @return callable|null
     */
    public function getOptionsScope(): ?callable
    {
        return $this->optionsScopeCallback;
    }

    /**
     * Check if a custom options scope is set.
     *
     * Not to be confused with ScopesOptions::hasOptionScopes() (plural "Scopes"):
     * this one reports whether a single closure was set via optionsScope(callable),
     * while hasOptionScopes() reports whether any scopedBy() declarations exist.
     *
     * @return bool
     */
    public function hasOptionsScope(): bool
    {
        return $this->optionsScopeCallback !== null;
    }

    /**
     * Set the limit for the options endpoint.
     * Use null to return all options without limit.
     *
     * @param int|null $limit
     * @return static
     */
    public function optionsLimit(?int $limit): static
    {
        $this->optionsLimit = $limit;
        $this->optionsLimitSet = true;
        return $this;
    }

    /**
     * Get the options limit.
     *
     * @return int|null
     */
    public function getOptionsLimit(): ?int
    {
        return $this->optionsLimit;
    }

    /**
     * Check if options limit has been explicitly set.
     *
     * @return bool
     */
    public function hasOptionsLimit(): bool
    {
        return $this->optionsLimitSet;
    }
}
