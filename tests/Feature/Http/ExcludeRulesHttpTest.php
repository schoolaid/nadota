<?php

use SchoolAid\Nadota\ResourceManager;
use SchoolAid\Nadota\Tests\Concerns\InteractsWithNadotaApi;
use SchoolAid\Nadota\Tests\Fixtures\Models\Student;
use SchoolAid\Nadota\Tests\Fixtures\Resources\ExcludeRulesStudentResource;

/**
 * `exclude_*` rules through the real HTTP routes (POST/PUT /{resourceKey}/resource): what a rule
 * excludes is not stored, wherever it comes from (JSON body, query string, form body) and however
 * deep (an attribute, a KeyValue key, ArrayField items). QA B2, B2-bis and the notes of the B2-bis
 * review (the JSON body through HTTP; nested keys).
 */
uses(InteractsWithNadotaApi::class);

beforeEach(function () {
    $this->bootNadotaApi();
    ResourceManager::registerResourceClass(ExcludeRulesStudentResource::class);

    $this->key = 'exclude-rules-student';
    $this->student = Student::create([
        'name' => 'Ana', 'email' => 'ana@x.com', 'bio' => 'old', 'settings' => ['discount' => 5],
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

it('keeps an excluded KeyValue key sent in the JSON body out of an update, and stores the other keys', function () {
    $this->putJson($this->apiUrl($this->key, $this->student->id), [
        'name' => 'Ana', 'email' => 'other@x.com', 'settings' => ['discount' => 99, 'color' => 'red'],
    ])->assertOk();

    expect($this->student->fresh()->settings)->toBe(['color' => 'red']);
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
