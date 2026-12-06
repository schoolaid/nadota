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
     * @param array<int, string> $path
     * @return void
     */
    public function forgetInputPath(array $path): void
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
            $this->forgetPathInBag($bag, $path);
        }

        if ($this->forgetPathInBag($this->files, $path)) {
            // allFiles() caches the converted files: rebuild them without this one
            $this->convertedFiles = null;
        }
    }

    /**
     * @param \Symfony\Component\HttpFoundation\ParameterBag $bag
     * @param array<int, string> $path
     * @return bool Whether something was removed.
     */
    private function forgetPathInBag($bag, array $path): bool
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

        if (!self::forgetPathInArray($value, $path)) {
            return false;
        }

        $bag->set($root, $value);

        return true;
    }

    /**
     * @param mixed $data
     * @param array<int, string> $path
     */
    private static function forgetPathInArray(mixed &$data, array $path): bool
    {
        $segment = array_shift($path);

        if (!is_array($data) || !array_key_exists($segment, $data)) {
            return false;
        }

        if ($path === []) {
            unset($data[$segment]);

            return true;
        }

        return self::forgetPathInArray($data[$segment], $path);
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
