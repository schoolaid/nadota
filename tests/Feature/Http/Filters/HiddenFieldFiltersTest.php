<?php

/*
 * QA B4: a filter is listed and applied only for fields the request may see (on the index or on
 * the detail view); FLT-004's filters of to-many relations hidden from the index still apply.
 */

use SchoolAid\Nadota\Http\Fields\Input;
use SchoolAid\Nadota\Http\Fields\Number;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;
use SchoolAid\Nadota\Resource;
use SchoolAid\Nadota\ResourceManager;
use SchoolAid\Nadota\Tests\Concerns\InteractsWithNadotaApi;
use SchoolAid\Nadota\Tests\Fixtures\Models\Student;

uses(InteractsWithNadotaApi::class);

class QaHiddenFilterResource extends Resource
{
    public string $model = Student::class;

    public function fields(NadotaRequest $request): array
    {
        return [
            Input::make('Name', 'name'),
            // Hidden from this user in every view (a stand-in for a permission check)
            Number::make('Age', 'age')->filterable()->hideWhen(fn ($request) => true),
            // Hidden from the index only by its flag: its filter still applies (FLT-004)
            Input::make('Status', 'status')->filterable()->hideFromIndex(),
        ];
    }
}

beforeEach(function () {
    $this->bootNadotaApi();
    ResourceManager::registerResourceClass(QaHiddenFilterResource::class);
    Student::create(['name' => 'A', 'age' => 10, 'status' => 'draft']);
    Student::create(['name' => 'B', 'age' => 50, 'status' => 'enrolled']);
});

it('neither lists nor applies the filter of a field hideWhen hides from the user (QA B4)', function () {
    $keys = collect($this->getJson($this->apiUrl('qa-hidden-filter', 'filters'))->assertOk()->json('data'))->pluck('key')->all();
    $rows = $this->getJson($this->apiUrl('qa-hidden-filter') . '?filters[age]=50')->assertOk()->json('data');

    expect($keys)->not->toContain('age')
        ->and($rows)->toHaveCount(2);
});

it('still applies the filter of a field hidden from the index but shown on detail (QA B4, FLT-004)', function () {
    $keys = collect($this->getJson($this->apiUrl('qa-hidden-filter', 'filters'))->assertOk()->json('data'))->pluck('key')->all();
    $rows = $this->getJson($this->apiUrl('qa-hidden-filter') . '?filters[status]=enrolled')->assertOk()->json('data');

    expect($keys)->toContain('status')
        ->and($rows)->toHaveCount(1);
});
