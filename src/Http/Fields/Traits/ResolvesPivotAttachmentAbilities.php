<?php

namespace SchoolAid\Nadota\Http\Fields\Traits;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use SchoolAid\Nadota\Contracts\ResourceInterface;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;

/**
 * canAttach / canDetach for the pivot relations that do not extend BelongsToMany
 * (MorphToMany, MorphedByMany): the same gate as BelongsToMany — attachable(), an existing
 * record, and the parent resource's policy with field context (`attach{Field}()`, `attach()`,
 * or `update()`). The attach/detach/sync URLs are only emitted when allowed.
 */
trait ResolvesPivotAttachmentAbilities
{
    protected function resolveCanAttach(Request $request, ?ResourceInterface $resource, ?Model $model): bool
    {
        return $this->resolvePivotAttachmentAbility($request, $resource, $model, 'attach');
    }

    protected function resolveCanDetach(Request $request, ?ResourceInterface $resource, ?Model $model): bool
    {
        return $this->resolvePivotAttachmentAbility($request, $resource, $model, 'detach');
    }

    protected function resolvePivotAttachmentAbility(Request $request, ?ResourceInterface $resource, ?Model $model, string $ability): bool
    {
        // Without a record (the create form) there is nothing to attach to
        if (!$this->attachable || !$model) {
            return false;
        }

        if (!$resource || !$request instanceof NadotaRequest) {
            return true;
        }

        return $resource->authorizedTo($request, $ability, $model, ['field' => $this->key()]);
    }

    /**
     * The attach/detach/sync props and URLs, gated like BelongsToMany's.
     */
    protected function applyPivotAttachmentProps(array $props, Request $request, ?Model $model, ?ResourceInterface $resource): array
    {
        $canAttach = $this->resolveCanAttach($request, $resource, $model);
        $canDetach = $this->resolveCanDetach($request, $resource, $model);

        $props['canAttach'] = $canAttach;
        $props['canDetach'] = $canDetach;

        if ($this->attachable) {
            $props['attachment'] = array_merge($this->getAttachmentConfig(), [
                'canAttach' => $canAttach,
                'canDetach' => $canDetach,
            ]);
        }

        if ($resource && $model) {
            $resourceKey = $resource::getKey();
            $fieldKey = $this->key();
            $modelId = $model->getKey();
            $apiPrefix = static::safeConfig('nadota.api.prefix', 'nadota-api');

            if ($canAttach) {
                $props['urls']['attachable'] = "/{$apiPrefix}/{$resourceKey}/resource/{$modelId}/attachable/{$fieldKey}";
                $props['urls']['attach'] = "/{$apiPrefix}/{$resourceKey}/resource/{$modelId}/attach/{$fieldKey}";
                $props['urls']['sync'] = "/{$apiPrefix}/{$resourceKey}/resource/{$modelId}/sync/{$fieldKey}";
            }

            if ($canDetach) {
                $props['urls']['detach'] = "/{$apiPrefix}/{$resourceKey}/resource/{$modelId}/detach/{$fieldKey}";
            }
        }

        return $props;
    }
}
