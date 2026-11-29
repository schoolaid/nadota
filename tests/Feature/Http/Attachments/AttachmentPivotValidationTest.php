<?php

use SchoolAid\Nadota\Tests\Concerns\InteractsWithNadotaApi;
use SchoolAid\Nadota\Tests\Fixtures\Models\Course;
use SchoolAid\Nadota\Tests\Fixtures\Models\Label;
use SchoolAid\Nadota\Tests\Fixtures\Models\Student;
use SchoolAid\Nadota\Tests\Fixtures\Resources\PivotStudentResource;

/**
 * POST /{resourceKey}/resource/{id}/attach/{field} and /sync/{field}: the pivot values are
 * validated against the rules of the field's pivotFields() (attachments roadmap Phase 5), and the
 * MorphToMany candidates follow attachableQuery() (TRT-023).
 */
uses(InteractsWithNadotaApi::class);

beforeEach(function () {
    $this->bootNadotaApi(array_merge($this->fixtureResources, [PivotStudentResource::class]));

    $this->ana = Student::create(['name' => 'Ana']);
    $this->math = Course::create(['name' => 'Math']);
    $this->art = Course::create(['name' => 'Art']);
});

describe('pivot fields rules', function () {
    it('attaches when the pivot values pass the pivot field rules', function (bool $keyedById) {
        $this->postJson($this->apiUrl('pivot-student', "{$this->ana->id}/attach/courses"), [
            'items' => [$this->math->id],
            'pivot' => $keyedById ? [$this->math->id => ['score' => 7]] : ['score' => 7],
        ])->assertOk();

        expect($this->ana->courses()->sole()->pivot->score)->toBe(7);
    })->with(['one row for every item' => false, 'rows keyed by item id' => true]);

    it('answers 422 with the pivot errors and writes nothing', function (string $case) {
        [$pivot, $errorKey] = match ($case) {
            'missing' => [null, 'pivot.score'],
            'out of range' => [['score' => 11], 'pivot.score'],
            'keyed, not an integer' => [[$this->math->id => ['score' => 'high']], "pivot.{$this->math->id}.score"],
            'not an object' => ['score', 'pivot'],
        };

        $this->postJson($this->apiUrl('pivot-student', "{$this->ana->id}/attach/courses"), array_filter(['items' => [$this->math->id], 'pivot' => $pivot]))
            ->assertStatus(422)
            ->assertJsonValidationErrors($errorKey);

        expect($this->ana->courses()->count())->toBe(0);
    })->with(['missing', 'out of range', 'keyed, not an integer', 'not an object']);

    it('uses the pivot field custom messages', function () {
        $this->postJson($this->apiUrl('pivot-student', "{$this->ana->id}/attach/courses"), ['items' => [$this->math->id], 'pivot' => ['score' => 11]])
            ->assertStatus(422)
            ->assertJsonPath('errors', ['pivot.score' => ['The score goes from 0 to 10.']]);
    });

    it('reports keyed rows under their item id', function () {
        $response = $this->postJson($this->apiUrl('pivot-student', "{$this->ana->id}/sync/courses"), [
            'items' => [$this->math->id, $this->art->id],
            'pivot' => [$this->math->id => ['score' => 5], $this->art->id => ['score' => 'high']],
        ])->assertStatus(422);

        expect(array_keys($response->json('errors')))->toBe(["pivot.{$this->art->id}.score"])
            ->and($this->ana->courses()->count())->toBe(0);
    });

    it('validates sync too, and syncs valid rows', function () {
        $this->postJson($this->apiUrl('pivot-student', "{$this->ana->id}/sync/courses"), [
            'items' => [$this->math->id],
            'pivot' => ['score' => 3],
        ])->assertOk();

        expect($this->ana->courses()->sole()->pivot->score)->toBe(3);
    });

    it('does not validate pivot data on detach', function () {
        $this->ana->courses()->attach($this->math->id, ['score' => 4]);

        $this->postJson($this->apiUrl('pivot-student', "{$this->ana->id}/detach/courses"), ['items' => [$this->math->id]])
            ->assertOk();

        expect($this->ana->courses()->count())->toBe(0);
    });
});

describe('MorphToMany candidates', function () {
    beforeEach(function () {
        $this->urgent = Label::create(['name' => 'Urgent']);
        $this->hidden = Label::create(['name' => 'Hidden']);
    });

    it('lists only the labels attachableQuery() leaves', function () {
        $this->getJson($this->apiUrl('pivot-student', "{$this->ana->id}/attachable/labels"))
            ->assertOk()
            ->assertJsonPath('data', [['id' => $this->urgent->id, 'label' => 'Urgent']]);
    });

    it('refuses ids outside attachableQuery() or unknown, and writes nothing', function () {
        $this->postJson($this->apiUrl('pivot-student', "{$this->ana->id}/attach/labels"), ['items' => [$this->urgent->id, $this->hidden->id, 999]])
            ->assertStatus(422)
            ->assertJsonPath('rejected', [$this->hidden->id, 999]);

        expect($this->ana->labels()->count())->toBe(0);
    });

    it('keeps accepting a label that is already attached', function () {
        $this->ana->labels()->attach($this->hidden->id);

        $this->postJson($this->apiUrl('pivot-student', "{$this->ana->id}/sync/labels"), ['items' => [$this->hidden->id, $this->urgent->id]])
            ->assertOk();

        expect($this->ana->labels()->pluck('fx_labels.id')->sort()->values()->all())->toBe([$this->urgent->id, $this->hidden->id]);
    });
});
