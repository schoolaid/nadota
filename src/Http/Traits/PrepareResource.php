<?php

namespace SchoolAid\Nadota\Http\Traits;

use SchoolAid\Nadota\Resource;
use SchoolAid\Nadota\ResourceManager;

trait PrepareResource
{
    protected ?Resource $resource = null;

    public function getResource(): Resource
    {
        $this->prepareResource();
        return $this->resource;
    }

    public function prepareResource(): void
    {
        if (!$this->resource) {
            $resourceKey = $this->route('resourceKey');
            $this->resource = app(ResourceManager::getResourceByKey($resourceKey));
        }
    }

    /**
     * The resource of the request when it has one (set, or named by the route), null otherwise.
     * Unlike getResource() it never aborts, so fields can call it from fill() outside a route.
     */
    public function findResource(): ?Resource
    {
        if (!$this->resource && $this->route('resourceKey') !== null) {
            $this->prepareResource();
        }

        return $this->resource;
    }

    /**
     * Set the resource instance manually.
     * Useful for relation contexts where we need to temporarily use a different resource.
     *
     * @param Resource $resource
     * @return void
     */
    public function setResource(Resource $resource): void
    {
        $this->resource = $resource;
    }
}
