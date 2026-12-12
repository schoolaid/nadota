<?php

namespace SchoolAid\Nadota\Http\Requests;

use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\ValidatedInput;
use SchoolAid\Nadota\Http\Traits\AuthorizesResources;
use SchoolAid\Nadota\Http\Traits\PrepareResource;

class NadotaRequest extends FormRequest
{
    use AuthorizesResources;
    use PrepareResource;

    /**
     * Custom validator instance for dynamic validation.
     */
    protected ?Validator $customValidator = null;

    /**
     * The inputs an `exclude_*` rule left out of the validated data, as paths
     * (`['metadata', 'discount']`). See excludeInputPaths().
     *
     * @var array<int, array<int, string>>
     */
    protected array $excludedInputPaths = [];

    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'action' => 'sometimes|string',
        ];
    }

    /**
     * Set a custom validator instance.
     *
     * @param Validator $validator
     * @return void
     */
    public function setCustomValidator(Validator $validator): void
    {
        $this->customValidator = $validator;
    }

    /**
     * Take an input out of every place the request reads it from: the query string, the form
     * body, the JSON body and the uploaded files. `offsetUnset()` only clears the input source
     * (the JSON or the form body), so a value also sent in the query string would still be read
     * by `input()`, `exists()` and `all()`.
     *
     * The key is taken as is (a dot is part of it); for a nested input use forgetInputPath().
     *
     * @param string $key
     * @return void
     */
    public function forgetInput(string $key): void
    {
        $this->forgetInputPath([$key]);
    }

    /**
     * Take a nested input (`['metadata', 'discount']` for `metadata.discount`) out of every place
     * the request reads it from, like forgetInput(): the rest of the parent value is kept.
     *
     * With $dropEmptiedParents, a parent left empty by the removal goes too (in that place only),
     * so a request that only carried that key no longer carries the parent at all.
     *
     * @param array<int, string> $path
     * @param bool $dropEmptiedParents
     * @return void
     */
    public function forgetInputPath(array $path, bool $dropEmptiedParents = false): void
    {
        $path = array_values(array_map('strval', $path));

        if ($path === []) {
            return;
        }

        $bags = [$this->query, $this->request];

        if ($this->isJson()) {
            $bags[] = $this->json();
        }

        foreach ($bags as $bag) {
            $this->forgetPathInBag($bag, $path, $dropEmptiedParents);
        }

        if ($this->forgetPathInBag($this->files, $path, $dropEmptiedParents)) {
            // allFiles() caches the converted files: rebuild them without this one
            $this->convertedFiles = null;
        }
    }

    /**
     * Take out the inputs an `exclude_*` rule left out of the validated data, and remember them
     * (excludedInputPaths()), so a field that fills itself from a value holding them can keep
     * what it stores there: KeyValue keeps the stored value of an excluded key, ArrayField keeps
     * the stored list on an update. A parent left empty goes too: a request that only carried
     * excluded keys does not touch the field.
     *
     * Replaces what a previous call remembered.
     *
     * @param array<int, array<int, string>> $paths
     * @return void
     */
    public function excludeInputPaths(array $paths): void
    {
        $this->excludedInputPaths = [];

        foreach ($paths as $path) {
            $path = array_values(array_map('strval', $path));

            if ($path === []) {
                continue;
            }

            $this->forgetInputPath($path, true);
            $this->excludedInputPaths[] = $path;
        }
    }

    /**
     * The inputs excludeInputPaths() took out. With an attribute (`metadata`, or `a.b` for a
     * nested one), only the paths below it, relative to it: `[['discount']]` for
     * `metadata.discount`.
     *
     * @param string|null $attribute
     * @return array<int, array<int, string>>
     */
    public function excludedInputPaths(?string $attribute = null): array
    {
        if ($attribute === null) {
            return $this->excludedInputPaths;
        }

        $prefix = explode('.', $attribute);
        $length = count($prefix);
        $paths = [];

        foreach ($this->excludedInputPaths as $path) {
            if (count($path) > $length && array_slice($path, 0, $length) === $prefix) {
                $paths[] = array_slice($path, $length);
            }
        }

        return $paths;
    }

    /**
     * @param \Symfony\Component\HttpFoundation\ParameterBag $bag
     * @param array<int, string> $path
     * @param bool $dropEmptiedParents
     * @return bool Whether something was removed.
     */
    private function forgetPathInBag($bag, array $path, bool $dropEmptiedParents = false): bool
    {
        $root = array_shift($path);
        $values = $bag->all();

        if (!array_key_exists($root, $values)) {
            return false;
        }

        if ($path === []) {
            $bag->remove($root);

            return true;
        }

        $value = $values[$root];

        if (!self::forgetPathInArray($value, $path, $dropEmptiedParents)) {
            return false;
        }

        if ($dropEmptiedParents && $value === []) {
            $bag->remove($root);
        } else {
            $bag->set($root, $value);
        }

        return true;
    }

    /**
     * @param mixed $data
     * @param array<int, string> $path
     * @param bool $dropEmptiedParents
     */
    private static function forgetPathInArray(mixed &$data, array $path, bool $dropEmptiedParents = false): bool
    {
        $segment = array_shift($path);

        if (!is_array($data) || !array_key_exists($segment, $data)) {
            return false;
        }

        if ($path === []) {
            unset($data[$segment]);

            return true;
        }

        if (!self::forgetPathInArray($data[$segment], $path, $dropEmptiedParents)) {
            return false;
        }

        // It held the removed key, so it was not empty before
        if ($dropEmptiedParents && $data[$segment] === []) {
            unset($data[$segment]);
        }

        return true;
    }

    /**
     * Get the custom validator instance.
     *
     * @return Validator|null
     */
    public function getCustomValidator(): ?Validator
    {
        return $this->customValidator;
    }
}
