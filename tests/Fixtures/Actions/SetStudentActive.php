<?php

namespace SchoolAid\Nadota\Tests\Fixtures\Actions;

use Illuminate\Support\Collection;
use SchoolAid\Nadota\Http\Actions\Action;
use SchoolAid\Nadota\Http\Fields\Toggle;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;

/**
 * Key: "set-student-active". Detail-only action with one Toggle whose default is the
 * record's current is_active when the request names exactly one record (the
 * actions-with-record contract, MarketAid D5): confirming without touching it keeps the state.
 */
class SetStudentActive extends Action
{
    protected bool $showOnIndex = false;

    public function fields(NadotaRequest $request): array
    {
        return [
            Toggle::make('Active', 'is_active')
                ->default((bool) $this->selectedModel()?->is_active)
                ->rules(['required', 'boolean']),
        ];
    }

    public function handle(Collection $models, NadotaRequest $request): mixed
    {
        $models->each(fn ($model) => $model->update(['is_active' => $request->boolean('is_active')]));

        return static::message("Updated {$models->count()} students");
    }
}
