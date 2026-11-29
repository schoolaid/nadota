<?php

namespace SchoolAid\Nadota\Http\Services;

use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use SchoolAid\Nadota\Contracts\ResourceForceDeleteInterface;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;
use SchoolAid\Nadota\Http\Services\Traits\HandlesServiceExceptions;
use SchoolAid\Nadota\Http\Traits\TracksActionEvents;

class ResourceForceDeleteService implements ResourceForceDeleteInterface
{
    use HandlesServiceExceptions;
    use TracksActionEvents;

    public function handle(NadotaRequest $request, $id): JsonResponse
    {
        $request->prepareResource();
        $resource = $request->getResource();

        // Check if model uses soft deletes
        if (!$resource->getUseSoftDeletes()) {
            return response()->json([
                'message' => 'This resource does not support force delete',
            ], 400);
        }

        // Get the model including trashed records
        $query = $resource->getQuery($request);
        $model = $query->withTrashed()->findOrFail($id);

        // Check authorization
        $request->authorized('forceDelete', $model);

        // $canForceDelete / canForceDelete() switch force deleting off regardless of the policy
        abort_unless($resource->canForceDelete($model, $request), 403);

        try {
            DB::beginTransaction();

            // Call before force delete hook
            $resource->beforeForceDelete($model, $request);

            // Track the force delete action before deleting
            $this->trackCustomAction('forceDelete', $model, $request, [], [
                'original' => $model->getAttributes(),
                'changes' => ['permanently_deleted' => true]
            ]);

            // Perform custom force delete logic
            $deleted = $resource->performForceDelete($model, $request);

            if (!$deleted) {
                throw new \Exception('Force delete operation failed');
            }

            // Call after force delete hook
            $resource->afterForceDelete($model, $request);

            DB::commit();
        } catch (\Throwable $e) {
            DB::rollBack();

            // abort(403), a ValidationException (422)... keep their status
            if ($this->carriesHttpResponse($e)) {
                throw $e;
            }

            return $this->serverErrorResponse('Failed to permanently delete resource', $e);
        }

        return response()->json([
            'message' => 'Resource permanently deleted',
        ], 200);
    }
}