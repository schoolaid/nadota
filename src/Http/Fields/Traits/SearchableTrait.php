<?php

namespace SchoolAid\Nadota\Http\Fields\Traits;

/**
 * Field search flags. They are only reported to the frontend (`searchable` in the field
 * payload): the index and options searches read the resource's $searchableAttributes /
 * $searchableRelations (ResourceSearchable), never these flags.
 */
trait SearchableTrait
{
    protected bool $searchable = false;
    protected bool $searchableGlobally = false;
    protected ?int $searchWeight = null;

    public function searchable(): static
    {
        $this->searchable = true;
        return $this;
    }

    public function notSearchable(): static
    {
        $this->searchable = false;
        $this->searchableGlobally = false;
        return $this;
    }

    /**
     * @deprecated No search reads it; configure the resource's $searchableAttributes instead.
     */
    public function searchableGlobally(): static
    {
        $this->searchableGlobally = true;
        $this->searchable = true;
        return $this;
    }

    /**
     * @deprecated No search reads it.
     */
    public function searchWeight(int $weight): static
    {
        $this->searchWeight = $weight;
        return $this;
    }

    public function isSearchable(): bool
    {
        return $this->searchable;
    }

    public function isSearchableGlobally(): bool
    {
        return $this->searchableGlobally;
    }

    public function getSearchWeight(): ?int
    {
        return $this->searchWeight;
    }
}
