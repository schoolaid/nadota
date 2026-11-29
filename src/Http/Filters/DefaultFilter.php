<?php

namespace SchoolAid\Nadota\Http\Filters;

use Illuminate\Validation\ValidationException;
use SchoolAid\Nadota\Http\Helpers\Like;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;

/**
 * Text filter: the column contains the value. "%" and "_" in the value match literally.
 */
class DefaultFilter  extends Filter
{
    public function apply(NadotaRequest $request, $query, $value)
    {
        if (!is_scalar($value)) {
            throw ValidationException::withMessages([
                "filters.{$this->key()}" => "The {$this->key()} filter expects a single text value.",
            ]);
        }

        if ($this->isBlank($value)) {
            return $query;
        }

        return Like::where($query, $this->field, (string) $value);
    }
}
