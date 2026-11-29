<?php

namespace SchoolAid\Nadota\Http\Fields\Traits;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use SchoolAid\Nadota\Contracts\ResourceInterface;

trait FieldResolveTrait
{
    /**
     * Resolve the field value for display: the display callback when there is one, otherwise the
     * stored value.
     *
     * The default is not a display fallback: it pre-fills the create form (toArray()['default'])
     * and is stored when a create leaves the attribute out (Field::fill()), so detail, edit and
     * index show what is stored, null included.
     *
     * Fields that override resolve() start with resolveDisplayCallback() to keep the callback.
     *
     * @param Request $request
     * @param Model $model
     * @param ResourceInterface|null $resource
     * @return mixed
     */
    public function resolve(Request $request, Model $model, ?ResourceInterface $resource): mixed
    {
        if ($this->usesDisplayCallback()) {
            return $this->resolveDisplayCallback($model, $resource);
        }

        return $model->{$this->getAttribute()};
    }

    /**
     * Whether a displayUsing() callback decides the displayed value.
     */
    protected function usesDisplayCallback(): bool
    {
        return method_exists($this, 'hasDisplayCallback') && $this->hasDisplayCallback();
    }

    /**
     * The value of the displayUsing() callback.
     */
    protected function resolveDisplayCallback(Model $model, ?ResourceInterface $resource): mixed
    {
        return call_user_func($this->displayCallback, $model, $resource);
    }

    /**
     * Resolve the field value for storing.
     *
     * @param Request $request
     * @param Model $model
     * @param ResourceInterface|null $resource
     * @param mixed $value
     * @return mixed
     */
    public function resolveForStore(Request $request, Model $model, ?ResourceInterface $resource, $value): mixed
    {
        if ($value === null && $this->hasDefault()) {
            return $this->resolveDefault($request, $model, $resource);
        }

        return $value;
    }

    /**
     * Resolve the field value for updating.
     *
     * @param Request $request
     * @param Model $model
     * @param ResourceInterface|null $resource
     * @param mixed $value
     * @return mixed
     */
    public function resolveForUpdate(Request $request, Model $model, ?ResourceInterface $resource, $value): mixed
    {
        if ($value === null && $this->hasDefault()) {
            return $this->resolveDefault($request, $model, $resource);
        }

        return $value;
    }
}
