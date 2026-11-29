<?php

namespace SchoolAid\Nadota\Http\Fields;

use SchoolAid\Nadota\Http\Fields\Enums\FieldType;

class DateTime extends Field
{
    use Traits\AppendsFormatRuleTrait;

    /**
     * Added last by getRules() (AppendsFormatRuleTrait), with min()/max() after it: without it a
     * value that is not a date reached the Eloquent date cast and failed there with a 500. A value
     * in the display format is turned into the store format first (normalizeInput()).
     */
    protected string $formatRule = 'date';

    protected string $component = 'field-datetime';
    protected string $format = 'Y-m-d H:i:s';
    protected ?string $storeFormat = null;
    protected ?\DateTimeInterface $minDate = null;
    protected ?\DateTimeInterface $maxDate = null;
    protected bool $dateOnly = false;
    protected bool $timeOnly = false;

    public function __construct(string $name, string $attribute)
    {
        parent::__construct($name, $attribute, FieldType::DATETIME->value, static::safeConfig('nadota.fields.datetime.component', 'FieldDateTime'));
    }

    /**
     * Set the format used when storing the value in the database.
     *
     * @param string $format
     * @return static
     */
    public function storeFormat(string $format): static
    {
        $this->storeFormat = $format;
        return $this;
    }

    /**
     * Get the store format, defaulting to the display format.
     *
     * @return string
     */
    protected function getStoreFormat(): string
    {
        if ($this->storeFormat !== null) {
            return $this->storeFormat;
        }

        // Use appropriate format based on field mode
        if ($this->dateOnly) {
            return 'Y-m-d';
        }

        if ($this->timeOnly) {
            return 'H:i:s';
        }

        return 'Y-m-d H:i:s';
    }

    /**
     * Transform a value for storage in the database.
     *
     * @param mixed $value
     * @return string|null
     */
    protected function transformForStorage(mixed $value): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }

        // Already a DateTimeInterface
        if ($value instanceof \DateTimeInterface) {
            return $value->format($this->getStoreFormat());
        }

        // Try parsing using the configured display format first (e.g. d/m/Y)
        $parsed = is_string($value) ? $this->parseDisplayFormat($value) : null;
        if ($parsed === false) {
            // 31/02 parses as 2 March, with a warning: hand the value on untouched instead
            return $value;
        }
        if ($parsed !== null) {
            return $parsed->format($this->getStoreFormat());
        }

        // Fallback: try to parse the value (handles ISO 8601 format from frontend). A value with
        // an offset is converted to the application timezone instead of keeping the offset's
        // wall-clock time.
        try {
            $dateTime = new \DateTime($value);
            $dateTime->setTimezone(new \DateTimeZone(date_default_timezone_get()));
            return $dateTime->format($this->getStoreFormat());
        } catch (\Exception $e) {
            // If parsing fails, return the original value and let the database handle/reject it
            return $value;
        }
    }

    /**
     * Before validation, a value written in the display format (`d/m/Y H:i`), which the `date` rule
     * cannot read, becomes the store format, as transformForStorage() would store it. Anything else
     * (ISO 8601 from the frontend, an unreadable value) stays as is for the rules.
     */
    public function normalizeInput(mixed $value): mixed
    {
        if (!is_string($value) || $value === '') {
            return $value;
        }

        $parsed = $this->parseDisplayFormat($value);

        // An impossible date in the display format (31/02) is left as sent, so the `date` rule
        // rejects it instead of storing the date it rolls over to
        return $parsed instanceof \DateTime ? $parsed->format($this->getStoreFormat()) : $value;
    }

    /**
     * Read a value written in the display format. "!" resets what the format leaves out (a
     * date-only format is midnight, not the current time of day). Null when the value is not in
     * that format; false when it is, but names an impossible date or time (PHP rolls 31/02 over
     * to March with a warning).
     */
    protected function parseDisplayFormat(string $value): \DateTime|false|null
    {
        $dateTime = \DateTime::createFromFormat('!' . $this->format, $value);

        if ($dateTime === false) {
            return null;
        }

        $errors = \DateTime::getLastErrors();

        if ($errors && ($errors['warning_count'] > 0 || $errors['error_count'] > 0)) {
            return false;
        }

        return $dateTime;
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
            $this->minDate ? 'after_or_equal:' . $this->minDate->format($this->getStoreFormat()) : null,
            $this->maxDate ? 'before_or_equal:' . $this->maxDate->format($this->getStoreFormat()) : null,
        ]));
    }

    /**
     * Resolve the field value for storing.
     * Transforms ISO 8601 format from frontend to database format.
     *
     * @param \Illuminate\Http\Request $request
     * @param \Illuminate\Database\Eloquent\Model $model
     * @param \SchoolAid\Nadota\Contracts\ResourceInterface|null $resource
     * @param mixed $value
     * @return mixed
     */
    public function resolveForStore(\Illuminate\Http\Request $request, \Illuminate\Database\Eloquent\Model $model, ?\SchoolAid\Nadota\Contracts\ResourceInterface $resource, $value): mixed
    {
        return $this->transformForStorage($value);
    }

    /**
     * Resolve the field value for updating.
     * Transforms ISO 8601 format from frontend to database format.
     *
     * @param \Illuminate\Http\Request $request
     * @param \Illuminate\Database\Eloquent\Model $model
     * @param \SchoolAid\Nadota\Contracts\ResourceInterface|null $resource
     * @param mixed $value
     * @return mixed
     */
    public function resolveForUpdate(\Illuminate\Http\Request $request, \Illuminate\Database\Eloquent\Model $model, ?\SchoolAid\Nadota\Contracts\ResourceInterface $resource, $value): mixed
    {
        return $this->transformForStorage($value);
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

    public function dateOnly(): static
    {
        $this->dateOnly = true;
        $this->timeOnly = false;
        $this->format = 'Y-m-d';
        return $this;
    }

    public function timeOnly(): static
    {
        $this->timeOnly = true;
        $this->dateOnly = false;
        $this->format = 'H:i:s';
        return $this;
    }
    protected function getProps(\Illuminate\Http\Request $request, ?\Illuminate\Database\Eloquent\Model $model, ?\SchoolAid\Nadota\Contracts\ResourceInterface $resource): array
    {
        return array_merge(parent::getProps($request, $model, $resource), [
            'format' => $this->format,
            'min' => $this->minDate?->format('Y-m-d'),
            'max' => $this->maxDate?->format('Y-m-d'),
            'dateOnly' => $this->dateOnly,
            'timeOnly' => $this->timeOnly,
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
}
