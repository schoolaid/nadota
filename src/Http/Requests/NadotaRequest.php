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
     * @param string $key
     * @return void
     */
    public function forgetInput(string $key): void
    {
        $this->query->remove($key);
        $this->request->remove($key);

        if ($this->isJson()) {
            $this->json()->remove($key);
        }

        if ($this->files->has($key)) {
            $this->files->remove($key);
            // allFiles() caches the converted files: rebuild them without this one
            $this->convertedFiles = null;
        }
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
