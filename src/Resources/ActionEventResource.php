<?php

namespace SchoolAid\Nadota\Resources;

use SchoolAid\Nadota\Http\Fields\Code;
use SchoolAid\Nadota\Http\Fields\Json;
use SchoolAid\Nadota\Resource;
use SchoolAid\Nadota\Http\Fields\Input;
use SchoolAid\Nadota\Http\Fields\DateTime;
use SchoolAid\Nadota\Http\Fields\Select;
use SchoolAid\Nadota\Http\Fields\Textarea;
use SchoolAid\Nadota\Http\Fields\Relations\BelongsTo;
use SchoolAid\Nadota\Http\Fields\Relations\MorphTo;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;
use SchoolAid\Nadota\Models\ActionEvent;
use SchoolAid\Nadota\Http\Filters\Filter;
use SchoolAid\Nadota\Http\Filters\SelectFilter;
use SchoolAid\Nadota\Http\Filters\NumberFilter;
use SchoolAid\Nadota\Http\Filters\DefaultFilter;
use SchoolAid\Nadota\Http\Filters\DateFilter;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Gate;

class ActionEventResource extends Resource
{
    /**
     * The model the resource corresponds to.
     *
     * @var string
     */
    public string $model = ActionEvent::class;

    /**
     * The single value that should be used to represent the resource when being displayed.
     *
     * @var string
     */
    public ?string $title = 'Action Events';

    /**
     * The columns that should be searched.
     *
     * @var array
     */
    protected array $searchableAttributes = [
        'batch_id',
        'name',
        'actionable_type',
        'model_type',
        'status',
    ];

    /**
     * The audit log has no soft deletes.
     */
    protected ?bool $usesSoftDeletes = false;

    /**
     * Relations eager-loaded on the index.
     */
    protected array $withOnIndex = ['user'];

    /**
     * The abilities the audit log can grant. Everything else (create, update, delete, restore,
     * forceDelete, attach…) is refused whatever the policy says: the log is read-only.
     */
    protected const READ_ABILITIES = ['viewAny', 'view', 'viewOptions', 'export'];

    public function displayInMenu(NadotaRequest $request): bool
    {
        return false;
    }

    /**
     * Read-only, and closed unless the app registers a policy for the event model: the log holds
     * field snapshots of every resource, so "no policy means allowed" would hand it to every user.
     */
    public function authorizedTo(NadotaRequest $request, string $action, $model = null, array $context = []): bool
    {
        if (!in_array($action, self::READ_ABILITIES, true)) {
            return false;
        }

        if (Gate::getPolicyFor($this->model) === null) {
            return false;
        }

        return parent::authorizedTo($request, $action, $model, $context);
    }

    /**
     * Get the fields displayed by the resource.
     *
     * @param NadotaRequest $request
     * @return array
     */
    public function fields(NadotaRequest $request): array
    {
        return [

            Input::make('Batch ID', 'batch_id')

                ->filterable()
                ->sortable()
                ->readonly()
                ->help('UUID for grouping related actions')
                ,

            BelongsTo::make('User', 'user')
                ->sortable()
                ->displayAttribute('name')
                ->readonly(),

            Input::make('Action Name', 'name')
                ->sortable()
                ->readonly()
                ->help('The name of the action performed'),

            Select::make('Status', 'status')
                ->options([
                    'running' => 'Running',
                    'finished' => 'Finished',
                    'failed' => 'Failed',
                ])
                ->sortable()
                ->readonly()
                ->default('running'),

            Input::make('Actionable Type', 'actionable_type')
                ->readonly()
                
                ->help('The resource class that was acted upon'),

            Input::make('Actionable ID', 'actionable_id')
                ->readonly()
                ,

            Input::make('Target Type', 'target_type')
                ->readonly()
                
                ->help('The model class that was targeted'),

            Input::make('Target ID', 'target_id')
                ->readonly()
                ,

            Input::make('Model Type', 'model_type')
                ->readonly()
                ->help('The model class that was affected'),

            Input::make('Model ID', 'model_id')
                ->readonly()
                ,

            Json::make('Fields', 'fields')
                ->readonly()
                ->help('JSON data of fields involved in the action'),

            Json::make('Original Data', 'original')
                ->readonly()
                ->help('Original state before changes'),

            Json::make('Changes', 'changes')
                ->readonly()
                ->help('Changes made during the action'),

            Json::make('Exception', 'exception')
                ->readonly()
                ->help('Error message if action failed'),

            DateTime::make('Created At', 'created_at')
                ->sortable()
                ->readonly()
                ->dateOnly(),

            DateTime::make('Updated At', 'updated_at')
                ->sortable()
                ->readonly()

                ->dateOnly(),
        ];
    }

    /**
     * Get the filters available for the resource.
     *
     * @param NadotaRequest $request
     * @return array
     */
    public function filters(NadotaRequest $request): array
    {
        return [
            SelectFilter::make('Action', 'name')
                ->options([
                    'create' => 'Create',
                    'update' => 'Update',
                    'delete' => 'Delete',
                    'restore' => 'Restore',
                    'forceDelete' => 'Force Delete',
                ]),

            SelectFilter::make('Status', 'status')
                ->options([
                    'running' => 'Running',
                    'finished' => 'Finished',
                    'failed' => 'Failed',
                ]),

            DefaultFilter::make('Model Type', 'model_type'),

            NumberFilter::make('Model ID', 'model_id'),

            NumberFilter::make('User ID', 'user_id'),

            DateFilter::make('Created At', 'created_at'),
        ];
    }
}