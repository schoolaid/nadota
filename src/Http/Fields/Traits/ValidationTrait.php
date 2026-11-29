<?php

namespace SchoolAid\Nadota\Http\Fields\Traits;

trait ValidationTrait
{
    protected array $rules = [];
    protected bool $required = false;
    protected array $conditionalRules = [];
    protected array $creationRules = [];
    protected array $updateRules = [];
    protected array $validationMessages = [];

    public function rules($rules): static
    {
        // Only a Closure without required parameters is called to build the rules: a string is a rule
        // even when it names a PHP function ('date', 'file'), an invokable object is a rule object and
        // a Closure taking ($attribute, $value, $fail) is a closure rule.
        if ($rules instanceof \Closure && (new \ReflectionFunction($rules))->getNumberOfRequiredParameters() === 0) {
            $rules = $rules();
        }

        $this->rules = array_merge($this->rules, (array) $rules);
        return $this;
    }

    /**
     * Set custom validation messages for this field.
     *
     * Keys are rule names ('required', 'max'), which apply to this field's
     * attribute, or full validator keys containing a dot ('photos.*.image',
     * 'commentable_id.required'). Messages pass through __(), so a translation
     * key or a string from the JSON translation files is translated.
     *
     * @param array $messages
     * @return static
     */
    public function validationMessages(array $messages): static
    {
        $this->validationMessages = array_merge($this->validationMessages, $messages);
        return $this;
    }

    /**
     * Get the custom validation messages keyed as the validator expects them.
     *
     * @return array
     */
    public function getValidationMessages(): array
    {
        $messages = [];

        foreach ($this->validationMessages as $key => $message) {
            $key = str_contains($key, '.') ? $key : $this->getValidationKey() . '.' . $key;
            $messages[$key] = __($message);
        }

        return $messages;
    }

    /**
     * The request key the field's rules validate: its attribute, or its key for the fields that have
     * no column (HasMany, BelongsToMany, MorphToMany, ...: they read the relation name).
     */
    public function getValidationKey(): string
    {
        $attribute = $this->getAttribute();

        return $attribute !== '' ? $attribute : $this->key();
    }

    public function required(): static
    {
        $this->required = true;
        if (!in_array('required', $this->rules)) {
            $this->rules[] = 'required';
        }
        return $this;
    }

    public function nullable(): static
    {
        if (!in_array('nullable', $this->rules)) {
            $this->rules[] = 'nullable';
        }
        return $this;
    }

    /**
     * Set rules that only apply when creating a resource.
     *
     * @param array $rules
     * @return static
     */
    public function creationRules(array $rules): static
    {
        $this->creationRules = $rules;
        return $this;
    }

    /**
     * Set rules that only apply when updating a resource.
     *
     * @param array $rules
     * @return static
     */
    public function updateRules(array $rules): static
    {
        $this->updateRules = $rules;
        return $this;
    }

    public function sometimes(callable $callback): static
    {
        $this->conditionalRules[] = $callback;
        return $this;
    }

    /**
     * @param mixed $value One value or a list of values. Booleans and null are sent as `true`,
     *                     `false` and `null`, the words Laravel converts back for a boolean or a
     *                     null input (with "1"/"" a JSON `true`/`false` would never match).
     */
    public function requiredIf(string $field, mixed $value): static
    {
        $this->rules[] = "required_if:{$field}," . $this->dependentRuleValues($value);
        return $this;
    }

    /**
     * @param mixed $value See requiredIf().
     */
    public function requiredUnless(string $field, mixed $value): static
    {
        $this->rules[] = "required_unless:{$field}," . $this->dependentRuleValues($value);
        return $this;
    }

    /**
     * Render the values of a required_if/required_unless rule.
     */
    protected function dependentRuleValues(mixed $value): string
    {
        $values = is_array($value) ? $value : [$value];

        return implode(',', array_map(fn ($item) => match (true) {
            $item === true => 'true',
            $item === false => 'false',
            $item === null => 'null',
            $item instanceof \BackedEnum => (string) $item->value,
            default => (string) $item,
        }, $values));
    }

    /**
     * Get base rules (without context). Used by frontend/toArray.
     */
    public function getRules(): array
    {
        $rules = $this->rules;

        // Apply conditional rules
        foreach ($this->conditionalRules as $callback) {
            $conditionalRules = call_user_func($callback);
            if ($conditionalRules) {
                $rules = array_merge($rules, (array) $conditionalRules);
            }
        }

        return $this->uniqueRules($rules);
    }

    /**
     * Get rules for a specific operation context (store or update).
     * Merges base rules with context-specific rules.
     * Context rules override conflicting base rules (e.g., nullable overrides required).
     *
     * @param bool $isUpdate
     * @return array
     */
    public function getRulesFor(bool $isUpdate): array
    {
        $rules = $this->getRules();

        $contextRules = $isUpdate ? $this->updateRules : $this->creationRules;

        if (!empty($contextRules)) {
            // Context rules override conflicting base rules (compared strictly: a Closure or an
            // array of keyed rules cannot be converted to a string)
            if (in_array('nullable', $contextRules, true)) {
                $rules = $this->withoutRule($rules, 'required');
            }
            if (in_array('required', $contextRules, true)) {
                $rules = $this->withoutRule($rules, 'nullable');
            }

            $rules = array_merge($rules, $contextRules);
        }

        return $this->uniqueRules($rules);
    }

    /**
     * Remove one string rule, keeping the keys of the others.
     */
    protected function withoutRule(array $rules, string $name): array
    {
        $kept = array_filter($rules, fn ($rule) => $rule !== $name);

        return array_is_list($rules) ? array_values($kept) : $kept;
    }

    /**
     * Deduplicate rules without triggering Closure-to-string conversion.
     * String rules are deduplicated; closures and rule objects are always kept as-is.
     * Rules under a string key (MorphTo's `['notable_type' => ..., 'notable_id' => ...]`) keep it.
     */
    protected function uniqueRules(array $rules): array
    {
        $keyed = [];
        $strings = [];
        $objects = [];

        foreach ($rules as $key => $rule) {
            if (is_string($key)) {
                $keyed[$key] = $rule;
            } elseif (is_string($rule)) {
                $strings[$rule] = $rule;
            } else {
                $objects[] = $rule;
            }
        }

        return array_merge($keyed, array_values($strings), $objects);
    }

    /**
     * Check if field is required, considering operation context.
     *
     * @param bool|null $isUpdate null = no context (base), true = update, false = creation
     * @return bool
     */
    public function isRequired(?bool $isUpdate = null): bool
    {
        // Without context the base rules decide, so a `required` added through rules() counts too
        $rules = $isUpdate === null ? $this->getRules() : $this->getRulesFor($isUpdate);

        return in_array('required', $rules, true) && !in_array('nullable', $rules, true);
    }
}
