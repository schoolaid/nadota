<?php

namespace SchoolAid\Nadota\Http\Fields;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use SchoolAid\Nadota\Contracts\ResourceInterface;
use SchoolAid\Nadota\Http\Fields\Enums\FieldType;

class Checkbox extends Field
{
    protected mixed $trueValue = 1;
    protected mixed $falseValue = 0;

    public function __construct(string $name, string $attribute)
    {
        parent::__construct($name, $attribute, FieldType::CHECKBOX->value, static::safeConfig('nadota.fields.checkbox.component', 'FieldCheckbox'));
    }

    public function trueValue(mixed $value): static
    {
        $this->trueValue = $value;
        return $this;
    }

    public function falseValue(mixed $value): static
    {
        $this->falseValue = $value;
        return $this;
    }

    protected function getProps(\Illuminate\Http\Request $request, ?\Illuminate\Database\Eloquent\Model $model, ?\SchoolAid\Nadota\Contracts\ResourceInterface $resource): array
    {
        return array_merge(parent::getProps($request, $model, $resource), [
            'trueValue' => $this->trueValue,
            'falseValue' => $this->falseValue,
        ]);
    }

    public function resolve(\Illuminate\Http\Request $request, \Illuminate\Database\Eloquent\Model $model, ?\SchoolAid\Nadota\Contracts\ResourceInterface $resource): mixed
    {
        if ($this->usesDisplayCallback()) {
            return $this->resolveDisplayCallback($model, $resource);
        }

        $value = $model->{$this->getAttribute()};

        // Return the actual value if it matches our custom values
        if ($value === $this->trueValue) {
            return true;
        }

        if ($value === $this->falseValue || $value === null) {
            return false;
        }

        // Fallback to boolean cast
        return (bool) $value;
    }

    public function resolveForStore(Request $request, Model $model, ?ResourceInterface $resource, $value): mixed
    {
        return $this->toStoredValue(parent::resolveForStore($request, $model, $resource, $value));
    }

    public function resolveForUpdate(Request $request, Model $model, ?ResourceInterface $resource, $value): mixed
    {
        return $this->toStoredValue(parent::resolveForUpdate($request, $model, $resource, $value));
    }

    /**
     * The true or false value for what the form sends ("false", "0", "on", true…) or the default.
     * Null stays null; a value that already is the true or false value is kept.
     */
    protected function toStoredValue(mixed $value): mixed
    {
        if ($value === null || $value === $this->trueValue || $value === $this->falseValue) {
            return $value;
        }

        return filter_var($value, FILTER_VALIDATE_BOOLEAN) ? $this->trueValue : $this->falseValue;
    }
}
