<?php

namespace SchoolAid\Nadota\Http\Resources\Menu;

use Illuminate\Http\Resources\Json\JsonResource;
use SchoolAid\Nadota\Contracts\MenuItemInterface;

class MenuItemResource extends JsonResource
{
    /**
     * @var MenuItemInterface
     */
    public $resource;

    public function toArray($request): array
    {
        return [
            'label' => $this->resource->getLabel(),
            'key' => $this->resource->getKey(),
            'icon' => $this->resource->getIcon(),
            'apiUrl' => $this->resource->getApiUrl(),
            'frontendUrl' => $this->resource->getFrontendUrl(),
            'children' => (new MenuResource($this->resource->getChildren()))->toArray($request),
            'order' => $this->resource->getOrder(),
            'isResource' => $this->resource->isResource(),
        ];
    }
}
