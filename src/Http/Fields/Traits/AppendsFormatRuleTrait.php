<?php

namespace SchoolAid\Nadota\Http\Fields\Traits;

/**
 * For fields that add a format rule of their own (`url`, `email`, Time's `date_format`): the rule
 * goes last, after the field's rules, and only if the field does not declare one with the same name
 * already (`url:http,https`, `email:rfc,dns`, `date_format:H:i`).
 *
 * After `required`: Laravel skips the rules that follow a failed `required`, so an empty value
 * reports only that it is required (with the format rule first it also said it was not valid). A
 * field that is not required gets `nullable`, otherwise the format rule rejects the empty value and
 * the field could never be cleared.
 *
 * The rules of rulesAfterFormatRule() (the min()/max() limits of Date, DateTime and Time) follow the
 * format rule, and only when it is the field's own: they are written in that format.
 *
 * The using class sets `protected string $formatRule`.
 */
trait AppendsFormatRuleTrait
{
    public function getRules(): array
    {
        $rules = parent::getRules();

        $strings = array_filter($rules, 'is_string');

        if (!in_array('required', $strings, true) && !in_array('nullable', $strings, true)) {
            array_unshift($rules, 'nullable');
        }

        return $this->declaresFormatRule($strings)
            ? $rules
            : [...$rules, $this->formatRule, ...$this->rulesAfterFormatRule()];
    }

    /**
     * Whether the field declares a rule that replaces the format rule (one with the same name).
     *
     * @param array<string> $rules
     */
    protected function declaresFormatRule(array $rules): bool
    {
        $name = explode(':', $this->formatRule, 2)[0];

        return (bool) array_filter($rules, fn (string $rule) => $rule === $name || str_starts_with($rule, $name . ':'));
    }

    /**
     * Rules that go after the format rule.
     *
     * @return array<string>
     */
    protected function rulesAfterFormatRule(): array
    {
        return [];
    }

    /**
     * The context rules (creationRules()/updateRules()) go after the base ones: the format rule (and
     * the rules that follow it) is moved back to the end so that it also follows a `required` that
     * only applies on store or update.
     */
    public function getRulesFor(bool $isUpdate): array
    {
        $rules = parent::getRulesFor($isUpdate);

        if (!in_array($this->formatRule, $rules, true)) {
            return $rules;
        }

        $last = [$this->formatRule, ...$this->rulesAfterFormatRule()];

        return [...array_values(array_filter($rules, fn ($rule) => !in_array($rule, $last, true))), ...$last];
    }
}
