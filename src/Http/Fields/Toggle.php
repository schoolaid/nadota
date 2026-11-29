<?php

namespace SchoolAid\Nadota\Http\Fields;

use SchoolAid\Nadota\Http\Fields\Enums\FieldType;

/**
 * A Checkbox drawn as a switch, with optional labels: it stores and resolves the true/false values
 * the same way.
 */
class Toggle extends Checkbox
{
    protected string $component = 'field-toggle';
    // Without labels the frontend shows its own translated yes/no (the old 'On'/'Off' were English)
    protected ?string $trueLabel = null;
    protected ?string $falseLabel = null;

    public function __construct(string $name, string $attribute)
    {
        Field::__construct($name, $attribute, FieldType::BOOLEAN->value, static::safeConfig('nadota.fields.toggle.component', 'FieldToggle'));
    }

    public function trueLabel(string $label): static
    {
        $this->trueLabel = $label;
        return $this;
    }

    public function falseLabel(string $label): static
    {
        $this->falseLabel = $label;
        return $this;
    }

    protected function getProps(\Illuminate\Http\Request $request, ?\Illuminate\Database\Eloquent\Model $model, ?\SchoolAid\Nadota\Contracts\ResourceInterface $resource): array
    {
        return array_merge([
            'trueLabel' => $this->trueLabel,
            'falseLabel' => $this->falseLabel,
        ], parent::getProps($request, $model, $resource));
    }
}
