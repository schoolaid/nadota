<?php

namespace SchoolAid\Nadota\Http\Fields;

use SchoolAid\Nadota\Http\Fields\Enums\FieldType;

class Date extends Field
{
    use Traits\AppendsFormatRuleTrait;

    /**
     * Added last by getRules() (AppendsFormatRuleTrait), with min()/max() after it: without it a
     * value that is not a date reached the Eloquent date cast and failed there with a 500.
     */
    protected string $formatRule = 'date';

    protected string $format = 'Y-m-d';
    protected ?\DateTimeInterface $minDate = null;
    protected ?\DateTimeInterface $maxDate = null;

    public function __construct(string $name, string $attribute)
    {
        parent::__construct($name, $attribute, FieldType::DATE->value, static::safeConfig('nadota.fields.date.component', 'FieldDate'));
    }

    public function format(string $format): static
    {
        $this->format = $format;
        return $this;
    }

    public function min(\DateTimeInterface $date): static
    {
        $this->minDate = $date;
        return $this;
    }

    public function max(\DateTimeInterface $date): static
    {
        $this->maxDate = $date;
        return $this;
    }

    /**
     * A declared `date_format:` replaces the `date` rule too.
     */
    protected function declaresFormatRule(array $rules): bool
    {
        return (bool) array_filter($rules, fn (string $rule) => $rule === 'date' || str_starts_with($rule, 'date_format:'));
    }

    protected function rulesAfterFormatRule(): array
    {
        return array_values(array_filter([
            $this->minDate ? 'after_or_equal:' . $this->minDate->format('Y-m-d') : null,
            $this->maxDate ? 'before_or_equal:' . $this->maxDate->format('Y-m-d') : null,
        ]));
    }

    protected function getProps(\Illuminate\Http\Request $request, ?\Illuminate\Database\Eloquent\Model $model, ?\SchoolAid\Nadota\Contracts\ResourceInterface $resource): array
    {
        return array_merge(parent::getProps($request, $model, $resource), [
            'format' => $this->format,
            'min' => $this->minDate?->format('Y-m-d'),
            'max' => $this->maxDate?->format('Y-m-d'),
        ]);
    }

    public function resolve(\Illuminate\Http\Request $request, \Illuminate\Database\Eloquent\Model $model, ?\SchoolAid\Nadota\Contracts\ResourceInterface $resource): mixed
    {
        if ($this->usesDisplayCallback()) {
            return $this->resolveDisplayCallback($model, $resource);
        }

        $value = $model->{$this->getAttribute()};
        if ($value instanceof \DateTimeInterface) {
            return $value->format($this->format);
        }
        return $value;
    }

    public function resolveForStore(\Illuminate\Http\Request $request, \Illuminate\Database\Eloquent\Model $model, ?\SchoolAid\Nadota\Contracts\ResourceInterface $resource, $value): mixed
    {
        if ($value === '' || $value === null) {
            return null;
        }
        return parent::resolveForStore($request, $model, $resource, $value);
    }

    public function resolveForUpdate(\Illuminate\Http\Request $request, \Illuminate\Database\Eloquent\Model $model, ?\SchoolAid\Nadota\Contracts\ResourceInterface $resource, $value): mixed
    {
        if ($value === '' || $value === null) {
            return null;
        }
        return parent::resolveForUpdate($request, $model, $resource, $value);
    }
}
