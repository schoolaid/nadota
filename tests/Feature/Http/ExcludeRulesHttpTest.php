<?php

use SchoolAid\Nadota\ResourceManager;
use SchoolAid\Nadota\Tests\Concerns\InteractsWithNadotaApi;
use SchoolAid\Nadota\Tests\Fixtures\Models\Student;
use SchoolAid\Nadota\Tests\Fixtures\Resources\DropItemStudentResource;
use SchoolAid\Nadota\Tests\Fixtures\Resources\ExcludeRulesStudentResource;

/**
 * `exclude_*` rules through the real HTTP routes (POST/PUT /{resourceKey}/resource): what a rule
 * excludes is not stored, wherever it comes from (JSON body, query string, form body) and however
 * deep (an attribute, a KeyValue key, ArrayField items). QA B2, B2-bis and the notes of the B2-bis
 * review (the JSON body through HTTP; nested keys).
 *
 * On an update what the rule excludes keeps its stored value, as an excluded attribute does: a
 * KeyValue key keeps its stored value, and the stored ArrayField list is not touched (QA B1 of
 * v2.1.2). The panel sends the whole KeyValue object and the whole list back on every edit.
 */
uses(InteractsWithNadotaApi::class);

beforeEach(function () {
    $this->bootNadotaApi();
    ResourceManager::registerResourceClass(ExcludeRulesStudentResource::class);
    ResourceManager::registerResourceClass(DropItemStudentResource::class);

    $this->key = 'exclude-rules-student';
    $this->student = Student::create([
        'name' => 'Ana', 'email' => 'ana@x.com', 'bio' => 'old', 'settings' => ['discount' => 5, 'color' => 'blue'],
        'skills' => ['php'],
    ]);
});

it('keeps an excluded attribute sent in the JSON body out of an update', function () {
    $this->putJson($this->apiUrl($this->key, $this->student->id), [
        'name' => 'Ana', 'email' => 'other@x.com', 'bio' => 'never stored, too long',
    ])->assertOk();

    expect($this->student->fresh()->bio)->toBe('old');
});

it('keeps an excluded attribute sent in the JSON body out of a store', function () {
    $this->postJson($this->apiUrl($this->key), [
        'name' => 'Beto', 'email' => 'other@x.com', 'bio' => 'never stored, too long',
    ])->assertCreated();

    expect(Student::where('name', 'Beto')->first()->bio)->toBeNull();
});

it('keeps an excluded attribute sent both in the JSON body and in the query string out of an update', function () {
    $this->putJson($this->apiUrl($this->key, $this->student->id) . '?bio=qqqqqqqqqq', [
        'name' => 'Ana', 'email' => 'other@x.com', 'bio' => 'jjjjjjjjjj',
    ])->assertOk();

    expect($this->student->fresh()->bio)->toBe('old');
});

it('keeps an excluded attribute sent in the query string with a form body out of an update', function () {
    $this->put($this->apiUrl($this->key, $this->student->id) . '?bio=' . urlencode('never stored, too long'), [
        'name' => 'Ana', 'email' => 'other@x.com',
    ], ['Accept' => 'application/json'])->assertOk();

    expect($this->student->fresh()->bio)->toBe('old');
});

it('keeps the stored value of an excluded KeyValue key sent in the JSON body, and stores the other keys', function () {
    $this->putJson($this->apiUrl($this->key, $this->student->id), [
        'name' => 'Ana', 'email' => 'other@x.com', 'settings' => ['discount' => 99, 'color' => 'red'],
    ])->assertOk();

    expect($this->student->fresh()->settings)->toEqual(['discount' => 5, 'color' => 'red']);
});

it('keeps the stored value of an excluded KeyValue key the panel sends back unchanged (QA B1, P1)', function () {
    $this->putJson($this->apiUrl($this->key, $this->student->id), [
        'name' => 'Ana', 'email' => 'other@x.com', 'settings' => ['discount' => 5, 'color' => 'red'],
    ])->assertOk();

    expect($this->student->fresh()->settings)->toEqual(['discount' => 5, 'color' => 'red']);
});

it('keeps the stored value of an excluded KeyValue key a form body sends back as JSON text (QA B1)', function () {
    $this->put($this->apiUrl($this->key, $this->student->id), [
        'name' => 'Ana', 'email' => 'other@x.com', 'settings' => json_encode(['discount' => 99, 'color' => 'red']),
    ], ['Accept' => 'application/json'])->assertOk();

    expect($this->student->fresh()->settings)->toEqual(['discount' => 5, 'color' => 'red']);
});

it('leaves the stored KeyValue alone when the request only carries an excluded key (QA B1, P4)', function (string $query, array $body) {
    $this->putJson($this->apiUrl($this->key, $this->student->id) . $query, [
        'name' => 'Ana', 'email' => 'other@x.com', ...$body,
    ])->assertOk();

    expect($this->student->fresh()->settings)->toEqual(['discount' => 5, 'color' => 'blue']);
})->with([
    'in the query string' => ['?settings[discount]=99', []],
    'in the JSON body' => ['', ['settings' => ['discount' => 99]]],
]);

it('leaves the stored ArrayField list alone when an item rule excludes the items sent (QA B1, P2)', function (array $skills) {
    $this->putJson($this->apiUrl($this->key, $this->student->id), [
        'name' => 'Ana', 'email' => 'other@x.com', 'skills' => $skills,
    ])->assertOk();

    expect($this->student->fresh()->skills)->toBe(['php']);
})->with([
    'the stored list sent back unchanged' => [['php']],
    'another list' => [['go', 'rb']],
]);

it('leaves the stored ArrayField list alone on an update where an item rule excludes some of the items', function () {
    $this->putJson($this->apiUrl('drop-item-student', $this->student->id), [
        'name' => 'Ana', 'skills' => ['ab', 'drop', 'cd'],
    ])->assertOk();

    expect($this->student->fresh()->skills)->toBe(['php']);
});

it('stores the items an item rule does not exclude on a store, re-indexed (QA P5)', function () {
    $this->postJson($this->apiUrl('drop-item-student'), [
        'name' => 'Pia', 'skills' => ['ab', 'drop', 'cd'],
    ])->assertCreated();

    expect(Student::where('name', 'Pia')->first()->skills)->toBe(['ab', 'cd']);
});

it('still validates the items an item rule does not exclude (QA P6)', function () {
    $this->postJson($this->apiUrl('drop-item-student'), [
        'name' => 'Pio', 'skills' => ['ab', 'drop', 'toolong'],
    ])->assertStatus(422);

    expect(Student::where('name', 'Pio')->exists())->toBeFalse();
});

it('stores the other KeyValue keys on a store, and no value when the only key sent is excluded', function () {
    $this->postJson($this->apiUrl($this->key), [
        'name' => 'Dora', 'email' => 'other@x.com', 'settings' => ['discount' => 99, 'color' => 'red'],
    ])->assertCreated();
    $this->postJson($this->apiUrl($this->key), [
        'name' => 'Eva', 'email' => 'other@x.com', 'settings' => ['discount' => 99],
    ])->assertCreated();

    expect(Student::where('name', 'Dora')->first()->settings)->toBe(['color' => 'red'])
        ->and(Student::where('name', 'Eva')->first()->settings)->toBeNull();
});

it('keeps the ArrayField items an item rule excludes out of a store', function () {
    $this->postJson($this->apiUrl($this->key), [
        'name' => 'Ciro', 'email' => 'other@x.com', 'skills' => ['way too long', 'also too long'],
    ])->assertCreated();

    expect(Student::where('name', 'Ciro')->first()->skills ?? [])->toBe([]);
});

it('validates and stores what the rules do not exclude', function () {
    $url = $this->apiUrl($this->key, $this->student->id);

    $this->putJson($url, ['name' => 'Ana', 'email' => 'edit@x.com', 'bio' => 'too long'])->assertStatus(422);
    $this->putJson($url . '?bio=toolong', ['name' => 'Ana', 'email' => 'edit@x.com'])->assertStatus(422);
    $this->putJson($url, ['name' => 'Ana', 'email' => 'edit@x.com', 'settings' => ['discount' => 99]])->assertStatus(422);
    $this->putJson($url, ['name' => 'Ana', 'email' => 'edit@x.com', 'skills' => ['ok', 'too long']])->assertStatus(422);

    expect($this->student->fresh()->bio)->toBe('old');

    $this->putJson($url, [
        'name' => 'Ana', 'email' => 'edit@x.com', 'bio' => 'new', 'settings' => ['discount' => 7], 'skills' => ['go'],
    ])->assertOk();

    $fresh = $this->student->fresh();
    expect($fresh->bio)->toBe('new')
        ->and($fresh->settings)->toBe(['discount' => 7])
        ->and($fresh->skills)->toBe(['go']);
});
