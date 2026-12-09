<?php

namespace SchoolAid\Nadota\Http\Fields;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use SchoolAid\Nadota\Contracts\ResourceInterface;
use SchoolAid\Nadota\Http\Fields\Enums\FieldType;

/**
 * A number read and written as a percentage: `12.5` is stored as `12.5` and shown as `12.5 %`.
 *
 * The stored value is the percentage itself (0–100 by default), not a fraction (0–1): nothing is
 * multiplied or divided between what is stored and what is shown.
 *
 * - `value` is sent as a number: a decimal column read as a string (`"12.50"`) is sent as `12.5`.
 * - Store/update accept a number or a numeric string; `null` and `""` store `null`.
 * - Rules: `numeric`, plus `min:`/`max:` when they are not null, and `nullable` unless required.
 * - Export: `number_format($value, $decimals, '.', ',') . '%'` (`"12.50%"`).
 * - Filters like a Number (exact, or a range with filterableRange()).
 */
class Percentage extends Field
{
    protected int|float|null $min = 0;
    protected int|float|null $max = 100;
    protected int|float $step = 0.01;
    protected int $decimals = 2;

    public function __construct(string $name, string $attribute)
    {
        parent::__construct($name, $attribute, FieldType::PERCENTAGE->value, static::safeConfig('nadota.fields.percentage.component', 'FieldPercentage'));
    }

    /**
     * The lowest accepted value (default 0); null removes the lower bound.
     */
    public function min(int|float|null $min): static
    {
        $this->min = $min;
        return $this;
    }

    /**
     * The highest accepted value (default 100); null removes the upper bound.
     */
    public function max(int|float|null $max): static
    {
        $this->max = $max;
        return $this;
    }

    /**
     * The step of the form input (default 0.01).
     */
    public function step(int|float $step): static
    {
        $this->step = $step;
        return $this;
    }

    /**
     * Decimals shown on the index/detail views and written on export (default 2).
     */
    public function decimals(int $decimals): static
    {
        $this->decimals = $decimals;
        return $this;
    }

    public function getRules(): array
    {
        $rules = parent::getRules();

        $strings = array_filter($rules, 'is_string');

        // Without `nullable`, `numeric` rejects the null that clears the field
        if (!in_array('required', $strings, true) && !in_array('nullable', $strings, true)) {
            $rules[] = 'nullable';
        }

        $rules[] = 'numeric';

        if ($this->min !== null) {
            $rules[] = 'min:' . $this->min;
        }

        if ($this->max !== null) {
            $rules[] = 'max:' . $this->max;
        }

        return $this->uniqueRules($rules);
    }

    protected function getProps(Request $request, ?Model $model, ?ResourceInterface $resource): array
    {
        return array_merge(parent::getProps($request, $model, $resource), [
            'min' => $this->min,
            'max' => $this->max,
            'step' => $this->step,
            'decimals' => $this->decimals,
        ]);
    }

    public function resolve(Request $request, Model $model, ?ResourceInterface $resource): mixed
    {
        if ($this->usesDisplayCallback()) {
            return $this->resolveDisplayCallback($model, $resource);
        }

        return $this->toNumber($model->{$this->getAttribute()});
    }

    protected function valueForFill(Request $request): mixed
    {
        return $this->toNumber(parent::valueForFill($request));
    }

    public function resolveForExport(Request $request, Model $model, ?ResourceInterface $resource): mixed
    {
        $value = $model->{$this->getAttribute()};

        if ($value === null || $value === '') {
            return null;
        }

        return number_format((float) $value, $this->decimals, '.', ',') . '%';
    }

    /**
     * A numeric string as a number (`"12.50"` → `12.5`, `"12"` → `12`), `""` as null. Anything else
     * is returned as is (validation rejects it before it is stored).
     */
    protected function toNumber(mixed $value): mixed
    {
        if ($value === '') {
            return null;
        }

        if (is_string($value) && is_numeric($value)) {
            return $value + 0;
        }

        return $value;
    }
}
