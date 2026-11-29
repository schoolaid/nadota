<?php

namespace SchoolAid\Nadota\Http\Services;

use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use SchoolAid\Nadota\Contracts\ResourceDestroyInterface;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;
use SchoolAid\Nadota\Http\Services\Traits\HandlesServiceExceptions;
use SchoolAid\Nadota\Http\Traits\TracksActionEvents;

class ResourceDestroyService implements ResourceDestroyInterface
{
    use HandlesServiceExceptions;
    use TracksActionEvents;
    public function handle(NadotaRequest $request, $id): JsonResponse
    {
        $request->prepareResource();
        $resource = $request->getResource();

        $model = $resource->getQuery($request)->findOrFail($id);

        $request->authorized('delete', $model);

        // $canDelete / canDelete() switch deletion off regardless of the policy
        abort_unless($resource->canDelete($model, $request), 403);

        try {
            DB::beginTransaction();

            // Call before delete hook
            $resource->beforeDelete($model, $request);

            // Track the delete action before deleting
            $this->trackDelete($model, $request);

            // Perform custom delete logic
            $deleted = $resource->performDelete($model, $request);

            if (!$deleted) {
                throw new \Exception('Delete operation failed');
            }

            // Call after delete hook
            $resource->afterDelete($model, $request);

            DB::commit();
        } catch (\Throwable $e) {
            DB::rollBack();

            // Call rollback hook if available (its signature takes an \Exception)
            if ($e instanceof \Exception && method_exists($resource, 'onDeleteFailed')) {
                $resource->onDeleteFailed($model, $request, $e);
            }

            // abort(403), a ValidationException (422)... keep their status
            if ($this->carriesHttpResponse($e)) {
                throw $e;
            }

            return $this->serverErrorResponse('Failed to delete resource', $e);
        }

        return response()->json([
            'message' => 'Resource deleted successfully',
        ], 200);
    }
}
