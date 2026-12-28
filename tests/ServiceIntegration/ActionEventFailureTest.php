<?php

use Illuminate\Database\QueryException;
use Illuminate\Log\Events\MessageLogged;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Schema;
use SchoolAid\Nadota\Http\Actions\Action;
use SchoolAid\Nadota\Http\Fields\Relations\BelongsToMany;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;
use SchoolAid\Nadota\Http\Services\ActionEventService;
use SchoolAid\Nadota\Http\Services\ActionExecutionService;
use SchoolAid\Nadota\Http\Services\Attachments\BelongsToManyAttachmentService;
use SchoolAid\Nadota\Jobs\LogActionEvent;
use SchoolAid\Nadota\Models\ActionEvent;
use SchoolAid\Nadota\Tests\Models\Tag;
use SchoolAid\Nadota\Tests\Models\TestModel;
use SchoolAid\Nadota\Tests\Resources\TestResource;

/**
 * When the audit event cannot be saved, the log and the failed event say which event it was and
 * what failed, never the values of the row. A QueryException's message carries the SQL with its
 * bindings, and the driver's own text can quote a value ("Duplicate entry 'x' for key …").
 */
const OLD_EMAIL = 'before.the.change@family.test';
const NEW_EMAIL = 'after.the.change@family.test';

beforeEach(function () {
    config()->set('nadota.action_events.enabled', true);
    config()->set('nadota.action_events.queue', false);
    config()->set('nadota.action_events.dispatch_events', false);
    config()->set('nadota.action_events.system_user_id', 7);

    $this->request = new NadotaRequest;
    $this->request->setResource(new TestResource);

    $this->logged = [];
    Event::listen(MessageLogged::class, function (MessageLogged $log) {
        if ($log->level === 'error') {
            $this->logged[] = ['message' => $log->message, 'context' => $log->context];
        }
    });
});

/** The database refuses every event but the failed ones, and its text quotes a value of the row. */
function refuseEventsOfTheDatabase(): void
{
    DB::unprepared(
        "CREATE TRIGGER refuse_events BEFORE INSERT ON action_events WHEN NEW.status <> 'failed'
         BEGIN SELECT RAISE(ABORT, 'Duplicate entry ''" . OLD_EMAIL . "'' for key'); END"
    );
}

/** The database refuses every event, the failed ones too. */
function refuseEveryEventOfTheDatabase(): void
{
    DB::unprepared("CREATE TRIGGER refuse_events BEFORE INSERT ON action_events BEGIN SELECT RAISE(ABORT, 'refused'); END");
}

function updatedModel(): TestModel
{
    $model = TestModel::create(['name' => 'Ana', 'email' => OLD_EMAIL]);
    $model->update(['email' => NEW_EMAIL]);

    return $model;
}

function eventData(TestModel $model): array
{
    return [
        'batch_id' => 'batch-1',
        'user_id' => 7,
        'name' => 'update',
        'actionable_type' => TestResource::class,
        'actionable_id' => 0,
        'target_type' => TestModel::class,
        'target_id' => $model->id,
        'model_type' => TestModel::class,
        'model_id' => $model->id,
        'fields' => ['email' => NEW_EMAIL],
        'status' => 'finished',
        'original' => ['email' => OLD_EMAIL],
        'changes' => ['email' => NEW_EMAIL],
    ];
}

function expectNoRowValues(mixed $stored): void
{
    expect(print_r($stored, true))->not->toContain(OLD_EMAIL)
        ->and(print_r($stored, true))->not->toContain(NEW_EMAIL);
}

it('logs which event the queued job could not save, without the values of the row', function () {
    $model = updatedModel();
    refuseEventsOfTheDatabase();

    (new LogActionEvent(eventData($model), 'update'))->handle();

    expect($this->logged)->toHaveCount(1)
        ->and($this->logged[0]['message'])->toBe('Failed to log action event in queue')
        ->and($this->logged[0]['context'])->toMatchArray([
            'action' => 'update',
            'batch_id' => 'batch-1',
            'user_id' => 7,
            'model_type' => TestModel::class,
            'model_id' => $model->id,
        ])
        ->and($this->logged[0]['context']['error'])->toContain('QueryException', 'SQLSTATE[23000]');
    expectNoRowValues($this->logged);

    $failed = ActionEvent::sole();
    expect($failed->status)->toBe('failed')
        ->and($failed->name)->toBe('update')
        ->and($failed->batch_id)->toBe('batch-1')
        ->and($failed->model_type)->toBe(TestModel::class)
        ->and($failed->model_id)->toBe($model->id)
        ->and($failed->exception)->toContain('QueryException', 'SQLSTATE[23000]');
    expectNoRowValues($failed->getAttributes());
});

// The job fails so that the queue can retry it; what it throws reaches failed_jobs and the reporter.
it('throws without the values of the row when the failed event cannot be saved either', function () {
    $model = updatedModel();
    refuseEveryEventOfTheDatabase();

    $thrown = null;
    try {
        (new LogActionEvent(eventData($model), 'update'))->handle();
    } catch (QueryException $e) {
        $thrown = $e;
    }

    expect($thrown)->not->toBeNull();
    expectNoRowValues($thrown->getMessage());
    expectNoRowValues($this->logged);
});

it('logs and stores a failed synchronous event without the values of the row', function () {
    $model = updatedModel();
    refuseEventsOfTheDatabase();

    (new ActionEventService)->logUpdate(
        $model,
        new TestResource,
        $this->request,
        ['email' => NEW_EMAIL],
        ['email' => OLD_EMAIL]
    );

    expect($this->logged)->toHaveCount(1)
        ->and($this->logged[0]['message'])->toBe('Failed to log action event')
        ->and($this->logged[0]['context'])->toMatchArray(['action' => 'update', 'model' => TestModel::class])
        ->and($this->logged[0]['context']['error'])->toContain('QueryException', 'SQLSTATE[23000]');
    expectNoRowValues($this->logged);

    $failed = ActionEvent::sole();
    expect($failed->status)->toBe('failed')
        ->and($failed->model_id)->toBe($model->id)
        ->and($failed->exception)->toContain('QueryException', 'SQLSTATE[23000]');
    expectNoRowValues($failed->getAttributes());
});

it('logs without SQL that the failed synchronous event could not be saved either', function () {
    $model = updatedModel();
    refuseEveryEventOfTheDatabase();

    $event = (new ActionEventService)->logUpdate($model, new TestResource, $this->request, ['email' => NEW_EMAIL]);

    expect($event->exists)->toBeFalse()
        ->and($this->logged)->toHaveCount(2)
        ->and($this->logged[1]['message'])->toBe('Failed to create failed action event record')
        ->and($this->logged[1]['context']['error'])->toContain('QueryException')->not->toContain('insert into');
    expectNoRowValues($this->logged);
});

// With the `database` queue the insert that fails is the job's, and its payload is the whole event.
it('logs an attachment that could not be queued without the payload of the job', function () {
    $model = TestModel::create(['name' => 'Ana']);
    $tag = Tag::create(['name' => 'T1']);
    config()->set('nadota.action_events.queue', true);
    config()->set('queue.default', 'database');
    Schema::dropIfExists('jobs');
    $this->request->merge(['items' => [$tag->id]]);

    (new BelongsToManyAttachmentService)->attach($this->request, $model, BelongsToMany::make('Tags', 'simpleTags'));

    expect($this->logged)->toHaveCount(1)
        ->and($this->logged[0]['message'])->toBe('Failed to track attachment action')
        ->and($this->logged[0]['context']['action'])->toBe('attach')
        ->and($this->logged[0]['context']['error'])
        ->toContain('QueryException')
        ->not->toContain('LogActionEvent');
});

it('stores the failed run of an action without the SQL that failed', function () {
    $model = updatedModel();
    $action = new class extends Action {
        public function handle(Collection $models, NadotaRequest $request): mixed
        {
            return DB::table('missing_table')->insert(['email' => NEW_EMAIL]);
        }
    };

    expect(fn () => (new ActionExecutionService(new ActionEventService))->execute($this->request, $action, [$model->id]))
        ->toThrow(QueryException::class, NEW_EMAIL);

    $failed = ActionEvent::sole();
    expect($failed->status)->toBe('failed')
        ->and($failed->exception)->toContain('QueryException');
    expectNoRowValues($failed->getAttributes());
});

it('markAsFailed stores a database error without its SQL', function () {
    $event = ActionEvent::create(['status' => 'running'] + eventData(TestModel::create(['name' => 'Ana'])));

    try {
        DB::table('missing_table')->insert(['email' => 'inserted@family.test']);
    } catch (QueryException $e) {
        $event->markAsFailed($e);
    }

    expect($event->fresh()->status)->toBe('failed')
        ->and($event->fresh()->exception)->toContain('QueryException')->not->toContain('inserted@family.test');
});

// The text of any other error is what says what failed: it does not carry the row.
it('keeps the text of an error that does not come from the database', function () {
    $data = ['fields' => ["\xB1\x31"]] + eventData(TestModel::create(['name' => 'Ana']));

    (new LogActionEvent($data, 'update'))->handle();

    expect($this->logged[0]['context']['error'])->toContain('Unable to encode attribute [fields]')
        ->and(ActionEvent::sole()->exception)->toContain('Unable to encode attribute [fields]');
});
