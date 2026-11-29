<?php

namespace SchoolAid\Nadota\Http\Services\Traits;

use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

/**
 * How the CRUD services answer an exception thrown inside their transaction
 * (by a hook, a perform* method or the save itself).
 */
trait HandlesServiceExceptions
{
    /**
     * Exceptions that already carry their HTTP answer (abort(403), a 422, a 404...):
     * after rolling back they go to Laravel's handler untouched.
     */
    protected function carriesHttpResponse(\Throwable $e): bool
    {
        return $e instanceof HttpExceptionInterface
            || $e instanceof HttpResponseException
            || $e instanceof ValidationException
            || $e instanceof AuthorizationException
            || $e instanceof ModelNotFoundException;
    }

    /**
     * A 500 with a generic message. The exception message is added as `error`
     * only when app.debug is on (it may hold SQL, table or column names);
     * the exception is always reported to the log.
     */
    protected function serverErrorResponse(string $message, \Throwable $e): JsonResponse
    {
        report($e);

        $body = ['message' => $message];

        if (config('app.debug')) {
            $body['error'] = $e->getMessage();
        }

        return response()->json($body, 500);
    }
}
