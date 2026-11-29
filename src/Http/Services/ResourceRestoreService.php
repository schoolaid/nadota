<?php

namespace SchoolAid\Nadota\Http\Services;

use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use SchoolAid\Nadota\Contracts\ResourceRestoreInterface;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;
use SchoolAid\Nadota\Http\Services\Traits\HandlesServiceExceptions;
use SchoolAid\Nadota\Http\Services\Traits\SerializesSavedRecord;
use SchoolAid\Nadota\Http\Traits\TracksActionEvents;

class ResourceRestoreService implements ResourceRestoreInterface
{
    use HandlesServiceExceptions;
    use SerializesSavedRecord;
    use TracksActionEvents;

    public function handle(NadotaRequest $request, $id): JsonResponse
    {
        $request->prepareResource();
        $resource = $request->getResource();

        // Check if model uses soft deletes
        if (!$resource->getUseSoftDeletes()) {
            return response()->json([
                'message' => 'This resource does not support restore',
            ], 400);
        }

        // Get the soft deleted model
        $query = $resource->getQuery($request);
        $model = $query->onlyTrashed()->findOrFail($id);

        // Check authorization
        $request->authorized('restore', $model);

        // $canRestore / canRestore() switch restoring off regardless of the policy
        abort_unless($resource->canRestore($model, $request), 403);

        try {
            DB::beginTransaction();

            // Call before restore hook
            $resource->beforeRestore($model, $request);

            // Perform custom restore logic
            $restored = $resource->performRestore($model, $request);

            if (!$restored) {
                throw new \Exception('Restore operation failed');
            }

            // Track the restore action
            $this->trackRestore($model, $request);

            // Refresh the model to get updated data
            $model->refresh();

            // Call after restore hook
            $resource->afterRestore($model, $request);

            DB::commit();
        } catch (\Throwable $e) {
            DB::rollBack();

            // abort(403), a ValidationException (422)... keep their status
            if ($this->carriesHttpResponse($e)) {
                throw $e;
            }

            return $this->serverErrorResponse('Failed to restore resource', $e);
        }

        return response()->json([
            'message' => 'Resource restored successfully',
            'data' => $this->savedRecordData($request, $resource, $model),
        ], 200);
    }
}