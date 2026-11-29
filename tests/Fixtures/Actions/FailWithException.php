<?php

namespace SchoolAid\Nadota\Tests\Fixtures\Actions;

use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;
use SchoolAid\Nadota\Http\Actions\Action;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;
use SchoolAid\Nadota\Tests\Fixtures\Models\Student;

/**
 * Key: "fail-with-exception". Detail-only, standalone. handle() throws what the `fail` input
 * names, to check over HTTP how ActionController maps exceptions (AUD-022): a ValidationException
 * (422), abort(403), a ModelNotFoundException (404).
 */
class FailWithException extends Action
{
    protected bool $showOnIndex = false;
    protected bool $standalone = true;

    public function handle(Collection $models, NadotaRequest $request): mixed
    {
        match ($request->input('fail')) {
            'validation' => throw ValidationException::withMessages(['subject' => 'Subject is taken.']),
            'forbidden' => abort(403, 'Not yours.'),
            'not-found' => Student::query()->findOrFail(999),
            default => null,
        };

        return static::message('Nothing failed');
    }
}
