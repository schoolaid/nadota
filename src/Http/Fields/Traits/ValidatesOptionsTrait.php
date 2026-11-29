<?php

namespace SchoolAid\Nadota\Http\Fields\Traits;

use Illuminate\Validation\Rule;

/**
 * For fields with a static list of options (Select, Radio, CheckboxList, Status): the submitted value
 * must be one of them (an `in:` rule, written as a string so the frontend can read it too).
 *
 * No rule is added when the field has no options, when its options come from somewhere else
 * (optionsFromEndpoint(), cascadeFrom(), scopedBy()) or after withoutOptionsValidation().
 *
 * The rule goes on the attribute, after the field's rules, with `nullable` when the field is not
 * required (so it can still be cleared). A list of values (CheckboxList, Select multiple) also gets
 * `array`: with it Laravel's `in` checks every item and reports under the field key.
 *
 * The using class implements optionValues().
 */
trait ValidatesOptionsTrait
{
    protected bool $validatesOptions = true;

    /**
     * Accept values outside the declared options (options the frontend completes or loads).
     */
    public function withoutOptionsValidation(): static
    {
        $this->validatesOptions = false;

        return $this;
    }

    /**
     * The values the field accepts.
     *
     * @return array<int, mixed>
     */
    abstract protected function optionValues(): array;

    /**
     * The `in:` rule for the declared options, or null when the options are not validated.
     */
    protected function optionsRule(): ?string
    {
        if (!$this->validatesOptions) {
            return null;
        }

        $dependencies = $this->dependencyConfig;

        if ($dependencies !== null && ($dependencies->options !== null || $dependencies->optionScopes !== [])) {
            return null;
        }

        $values = array_values(array_filter(
            $this->optionValues(),
            fn ($value) => is_scalar($value) || $value instanceof \BackedEnum
        ));

        return $values === [] ? null : (string) Rule::in($values);
    }

    /**
     * Append the options rule to the field's rules.
     */
    protected function withOptionsRule(array $rules, bool $list = false): array
    {
        $rule = $this->optionsRule();

        if ($rule === null) {
            return $rules;
        }

        $strings = array_filter($rules, 'is_string');

        if (!in_array('required', $strings, true) && !in_array('nullable', $strings, true)) {
            array_unshift($rules, 'nullable');
        }

        if ($list && !in_array('array', $strings, true)) {
            $rules[] = 'array';
        }

        return [...$rules, $rule];
    }

    /**
     * Before validation: a boolean, which is what resolve() gives for a column cast to boolean,
     * becomes 0/1 when the options are 0 and 1. The `in:` rule compares strings, and false is
     * "", so an untouched edit of a `[0 => 'No', 1 => 'Yes']` field was a 422. Fields without
     * their own normalizeInput() get it here; CheckboxList applies it to each item.
     */
    public function normalizeInput(mixed $value): mixed
    {
        return $this->normalizeOptionValue($value);
    }

    protected function normalizeOptionValue(mixed $value): mixed
    {
        if (is_array($value)) {
            return array_map(fn ($item) => $this->normalizeOptionValue($item), $value);
        }

        if (!is_bool($value) || !$this->validatesOptions) {
            return $value;
        }

        $strings = array_map(fn ($option) => (string) ($option instanceof \BackedEnum ? $option->value : $option), $this->optionValues());

        return in_array((string) (int) $value, $strings, true) ? (int) $value : $value;
    }
}
