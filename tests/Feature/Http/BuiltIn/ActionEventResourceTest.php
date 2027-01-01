<?php

use Illuminate\Support\Facades\Gate;
use SchoolAid\Nadota\Models\ActionEvent;
use SchoolAid\Nadota\Resources\ActionEventResource;
use SchoolAid\Nadota\Tests\Concerns\InteractsWithNadotaApi;
use SchoolAid\Nadota\Tests\Fixtures\Models\Student;
use SchoolAid\Nadota\Tests\Fixtures\Resources\StudentResource;
use Symfony\Component\HttpFoundation\StreamedResponse;

/*
 * The package registers ActionEventResource itself (ResourceServiceProvider)
 * whenever action_events.enabled is true. It is hidden from the menu but its
 * whole CRUD surface is routable under /nadota-api/action-event/resource.
 *
 * Events are created with a null user_id: the BelongsTo "user" field would
 * otherwise query a users table the test schema does not have.
 */

uses(InteractsWithNadotaApi::class);

beforeEach(function () {
    $this->bootNadotaApi([StudentResource::class, ActionEventResource::class]);
    $this->useRealAuthorization(); // no ActionEvent policy registered, as in a fresh install

    $this->event = ActionEvent::create([
        'user_id' => null,
        'name' => 'update',
        'actionable_type' => StudentResource::class,
        'target_type' => Student::class,
        'model_type' => Student::class,
        'model_id' => 99,
        'fields' => ['email' => 'secret@example.com'],
        'original' => ['email' => 'old@example.com'],
        'changes' => ['email' => 'secret@example.com'],
    ]);
});

it('is routable under the action-event key once the app grants it a policy', function () {
    Gate::policy(ActionEvent::class, ActionEventResourceAllowAllPolicy::class);

    $this->getJson('/nadota-api/action-event/resource/info')
        ->assertOk()
        ->assertJsonPath('data.key', 'action-event')
        ->assertJsonPath('data.title', 'Action Events');
});

it('does not list the global audit log to a user without an ActionEvent policy', function () {
    $this->getJson('/nadota-api/action-event/resource')->assertForbidden();
});

it('does not let a user without an ActionEvent policy delete an audit event', function () {
    $this->deleteJson('/nadota-api/action-event/resource/' . $this->event->id)->assertForbidden();

    expect(ActionEvent::whereKey($this->event->id)->exists())->toBeTrue();
});

it('does not let a user without an ActionEvent policy update an audit event', function () {
    $this->putJson('/nadota-api/action-event/resource/' . $this->event->id, ['name' => 'tampered'])->assertForbidden();
});

it('searches the audit log by the columns it declares in $search', function () {
    expect((new ActionEventResource())->isSearchable())->toBeTrue()
        ->and((new ActionEventResource())->getSearchableAttributes())->toContain('name', 'batch_id');
});

it('lists the audit log when the app policy allows it, but never lets it be written', function () {
    Gate::policy(ActionEvent::class, ActionEventResourceAllowAllPolicy::class);

    $this->getJson('/nadota-api/action-event/resource')->assertOk()->assertJsonPath('data.0.id', $this->event->id);
    $this->putJson('/nadota-api/action-event/resource/' . $this->event->id, ['name' => 'tampered'])->assertForbidden();
    $this->deleteJson('/nadota-api/action-event/resource/' . $this->event->id)->assertForbidden();

    expect(ActionEvent::whereKey($this->event->id)->value('name'))->toBe('update');
});

it('gives the audit log without the values that a stored database error carries', function (string $url) {
    Gate::policy(ActionEvent::class, ActionEventResourceAllowAllPolicy::class);
    $this->event->update([
        'status' => 'failed',
        'exception' => 'SQLSTATE[22001]: String data, right truncated: 1406 Data too long (Connection: tenant, SQL: insert into `action_events` values ("value-of-the-row"))',
    ]);

    $response = $this->get('/nadota-api/action-event/resource' . str_replace('{id}', $this->event->id, $url))->assertOk();
    $body = $response->baseResponse instanceof StreamedResponse ? $response->streamedContent() : $response->getContent();

    expect($body)->not->toContain('value-of-the-row')
        ->and($this->event->getRawOriginal('exception'))->toContain('value-of-the-row');
})->with(['list' => '', 'record' => '/{id}', 'export' => '/export?format=csv']);

it('keeps the codes of a stored database error in the record', function () {
    Gate::policy(ActionEvent::class, ActionEventResourceAllowAllPolicy::class);
    $this->event->update(['status' => 'failed', 'exception' => 'SQLSTATE[22001]: Data: 1406 Too long (SQL: update x)']);

    expect($this->getJson('/nadota-api/action-event/resource/' . $this->event->id)->assertOk()->getContent())
        ->toContain('SQLSTATE[22001] 1406');
});

/** A policy that allows reading and writing, to show the resource refuses writes on its own. */
class ActionEventResourceAllowAllPolicy
{
    public function viewAny($user): bool
    {
        return true;
    }

    public function view($user, $event): bool
    {
        return true;
    }

    public function update($user, $event): bool
    {
        return true;
    }

    public function delete($user, $event): bool
    {
        return true;
    }
}
