<?php

namespace SchoolAid\Nadota\Http\Fields\DataTransferObjects;

use SchoolAid\Nadota\Http\Fields\Enums\DependencyOperator;

class DependencyDTO
{
    /**
     * Fields that this field depends on.
     *
     * @var array<string>
     */
    public array $fields = [];

    /**
     * Visibility conditions.
     *
     * @var array<array{field: string, operator: string, value?: mixed}>
     */
    public array $visibility = [];

    /**
     * Disabled state conditions.
     *
     * @var array<array{field: string, operator: string, value?: mixed}>
     */
    public array $disabled = [];

    /**
     * Required state conditions.
     *
     * @var array<array{field: string, operator: string, value?: mixed}>
     */
    public array $required = [];

    /**
     * Dynamic options configuration.
     *
     * @var array{endpoint?: string, paramField?: string, paramName?: string, cascadeFrom?: string, scope?: list<array{field: string, optional: bool}>}|null
     */
    public ?array $options = null;

    /**
     * Option scopes declared via ScopesOptions::scopedBy(), keyed by observed field.
     *
     * @var array<string, array{field: string, optional: bool}>
     */
    public array $optionScopes = [];

    /**
     * Computed value formula (evaluated in frontend).
     */
    public ?string $compute = null;

    /**
     * Clear value when dependency changes.
     */
    public bool $clearOnChange = false;

    /**
     * Debounce time in milliseconds for dependency updates.
     */
    public int $debounce = 0;

    public function __construct(array $fields = [])
    {
        $this->fields = $fields;
    }

    /**
     * Add a visibility condition.
     */
    public function addVisibilityCondition(string $field, DependencyOperator $operator, mixed $value = null): static
    {
        $condition = [
            'field' => $field,
            'operator' => $operator->value,
        ];

        if ($operator->requiresValue()) {
            $condition['value'] = $value;
        }

        $this->visibility[] = $condition;

        return $this;
    }

    /**
     * Add a disabled condition.
     */
    public function addDisabledCondition(string $field, DependencyOperator $operator, mixed $value = null): static
    {
        $condition = [
            'field' => $field,
            'operator' => $operator->value,
        ];

        if ($operator->requiresValue()) {
            $condition['value'] = $value;
        }

        $this->disabled[] = $condition;

        return $this;
    }

    /**
     * Add a required condition.
     */
    public function addRequiredCondition(string $field, DependencyOperator $operator, mixed $value = null): static
    {
        $condition = [
            'field' => $field,
            'operator' => $operator->value,
        ];

        if ($operator->requiresValue()) {
            $condition['value'] = $value;
        }

        $this->required[] = $condition;

        return $this;
    }

    /**
     * Set dynamic options configuration.
     */
    public function setOptionsConfig(string $endpoint, ?string $paramField = null, ?string $paramName = null): static
    {
        // Merge, like setCascadeFrom(): a cascadeFrom() declared first is kept
        $this->options = array_merge($this->options ?? [], [
            'endpoint' => $endpoint,
            'paramField' => $paramField,
            'paramName' => $paramName ?? $paramField,
        ]);

        return $this;
    }

    /**
     * Set cascade options from another field.
     */
    public function setCascadeFrom(string $field): static
    {
        $this->options = $this->options ?? [];
        $this->options['cascadeFrom'] = $field;

        return $this;
    }

    /**
     * Register an option scope. Re-declaring the same field replaces it.
     *
     * Stores OptionScopeDTO::toArray() as the single definition of the
     * frontend-facing scope shape, so it is not duplicated here.
     */
    public function addOptionScope(OptionScopeDTO $scope): static
    {
        $this->optionScopes[$scope->field] = $scope->toArray();

        return $this;
    }

    /**
     * Set computed formula.
     */
    public function setCompute(string $formula): static
    {
        $this->compute = $formula;

        return $this;
    }

    /**
     * Check if this DTO has any dependencies configured.
     */
    public function hasDependencies(): bool
    {
        return !empty($this->fields)
            || !empty($this->visibility)
            || !empty($this->disabled)
            || !empty($this->required)
            || $this->options !== null
            || $this->compute !== null
            || $this->optionScopes !== [];
    }

    /**
     * Convert to array for JSON serialization.
     */
    public function toArray(): array
    {
        if (!$this->hasDependencies()) {
            return [];
        }

        $data = [];

        if (!empty($this->fields)) {
            $data['fields'] = $this->fields;
        }

        if (!empty($this->visibility)) {
            $data['visibility'] = $this->visibility;
        }

        if (!empty($this->disabled)) {
            $data['disabled'] = $this->disabled;
        }

        if (!empty($this->required)) {
            $data['required'] = $this->required;
        }

        if ($this->options !== null) {
            $data['options'] = $this->options;
        }

        if ($this->optionScopes !== []) {
            $data['options'] = array_merge(
                $data['options'] ?? [],
                ['scope' => array_values($this->optionScopes)]
            );
        }

        if ($this->compute !== null) {
            $data['compute'] = $this->compute;
        }

        if ($this->clearOnChange) {
            $data['clearOnChange'] = true;
        }

        if ($this->debounce > 0) {
            $data['debounce'] = $this->debounce;
        }

        return $data;
    }
}
