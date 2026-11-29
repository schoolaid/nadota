<?php

use SchoolAid\Nadota\Http\Criteria\FilterCriteria;
use SchoolAid\Nadota\Http\Filters\Filter;
use SchoolAid\Nadota\Http\Filters\NumberFilter;
use SchoolAid\Nadota\Http\Filters\SelectFilter;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;
use SchoolAid\Nadota\Tests\Fixtures\FixtureSchema;
use SchoolAid\Nadota\Tests\Fixtures\Models\Student;

/** A filter that only records the values it is applied with. */
function filterCriteriaSpy(string $name, string $field): Filter
{
    return new class($name, $field) extends Filter {
        public array $applied = [];

        public function apply(NadotaRequest $request, $query, $value)
        {
            $this->applied[] = $value;

            return $query;
        }
    };
}

it('applies each filter whose key matches a submitted value', function () {
    $status = filterCriteriaSpy('Status', 'status');
    $age = filterCriteriaSpy('Age', 'age');

    (new FilterCriteria(['status' => 'draft', 'age' => '10']))->apply(createNadotaRequest(), Student::query(), [$status, $age]);

    expect($status->applied)->toBe(['draft'])
        ->and($age->applied)->toBe(['10']);
});

it('matches on key() (the field), not on the label or id', function () {
    $filter = filterCriteriaSpy('Status Filter', 'status');

    (new FilterCriteria(['Status Filter' => 'x', 'status-filter' => 'y', 'statusfilter' => 'z']))
        ->apply(createNadotaRequest(), Student::query(), [$filter]);

    expect($filter->applied)->toBe([]);
});

it('ignores submitted keys that no filter declares', function () {
    $status = filterCriteriaSpy('Status', 'status');

    $query = Student::query();
    $result = (new FilterCriteria(['unknown' => 'x', 'name' => 'Ana']))->apply(createNadotaRequest(), $query, [$status]);

    expect($status->applied)->toBe([])
        ->and($result)->toBe($query);
});

it('leaves filters without a submitted value alone', function () {
    $status = filterCriteriaSpy('Status', 'status');

    (new FilterCriteria([]))->apply(createNadotaRequest(), Student::query(), [$status]);

    expect($status->applied)->toBe([]);
});

it('skips null values but forwards every other "empty" value to the filter', function () {
    $filter = filterCriteriaSpy('Status', 'status');

    foreach ([null, '', '0', 0, false, []] as $value) {
        (new FilterCriteria(['status' => $value]))->apply(createNadotaRequest(), Student::query(), [$filter]);
    }

    expect($filter->applied)->toBe(['', '0', 0, false, []]);
});

it('applies only the first filter when two filters share a key', function () {
    $fieldFilter = filterCriteriaSpy('Age', 'age');
    $resourceFilter = filterCriteriaSpy('Age Range', 'age');

    (new FilterCriteria(['age' => '10']))->apply(createNadotaRequest(), Student::query(), [$fieldFilter, $resourceFilter]);

    expect($fieldFilter->applied)->toBe(['10'])
        ->and($resourceFilter->applied)->toBe([]);
});

it('accepts filters as any iterable collection', function () {
    $status = filterCriteriaSpy('Status', 'status');

    (new FilterCriteria(['status' => 'draft']))->apply(createNadotaRequest(), Student::query(), collect([$status]));

    expect($status->applied)->toBe(['draft']);
});

it('AND-combines several filters on a real query', function () {
    FixtureSchema::create();
    Student::create(['name' => 'Ana', 'status' => 'draft', 'age' => 10]);
    Student::create(['name' => 'Bob', 'status' => 'draft', 'age' => 12]);
    Student::create(['name' => 'Cid', 'status' => 'enrolled', 'age' => 10]);

    $query = (new FilterCriteria(['status' => 'draft', 'age' => '10']))->apply(
        createNadotaRequest(),
        Student::query(),
        [new SelectFilter('Status', 'status'), new NumberFilter('Age', 'age')]
    );

    expect($query->pluck('name')->all())->toBe(['Ana']);
});

it('returns the builder each filter hands back', function () {
    $replacement = Student::query()->where('name', 'replaced');
    $filter = new class('Status', 'status', $replacement) extends Filter {
        public function __construct($name, $field, private $replacement)
        {
            parent::__construct($name, $field);
        }

        public function apply(NadotaRequest $request, $query, $value)
        {
            return $this->replacement;
        }
    };

    $result = (new FilterCriteria(['status' => 'x']))->apply(createNadotaRequest(), Student::query(), [$filter]);

    expect($result)->toBe($replacement);
});

// --- unique keys (FLT-001) -----------------------------------------------------------------

it('renames a later filter whose key is taken and keeps the first one as it is', function () {
    [$field, $resource] = FilterCriteria::uniqueKeys([new SelectFilter('Status', 'status'), new SelectFilter('Status Filter', 'status')]);

    expect($field->key())->toBe('status')
        ->and($field->getFilterKeys())->toBe(['value' => 'status'])
        ->and($resource->key())->toBe('status_2')
        ->and($resource->getFilterKeys())->toBe(['value' => 'status_2']);
});

it('keeps the free _from/_to request keys of a range filter renamed for its key', function () {
    [, $range] = FilterCriteria::uniqueKeys([new NumberFilter('Age', 'age'), NumberFilter::make('Age Range', 'age')->range()]);

    expect($range->key())->toBe('age_2')
        ->and($range->getFilterKeys())->toBe(['from' => 'age_from', 'to' => 'age_to']);
});

it('moves the request keys of a range filter when another range filter already listens on them', function () {
    [$first, $second] = FilterCriteria::uniqueKeys([
        NumberFilter::make('Age', 'age')->range(),
        NumberFilter::make('Age Range', 'age')->range(),
    ]);

    expect($first->getFilterKeys())->toBe(['from' => 'age_from', 'to' => 'age_to'])
        ->and($second->key())->toBe('age_2')
        ->and($second->getFilterKeys())->toBe(['from' => 'age_2_from', 'to' => 'age_2_to']);
});

it('renames a filter whose key is a request key of an earlier range filter', function () {
    [, $exact] = FilterCriteria::uniqueKeys([NumberFilter::make('Age', 'age')->range(), new NumberFilter('Age From', 'age_from')]);

    expect($exact->key())->toBe('age_from_2');
});

it('lets withKey() choose the key and the request keys of a filter', function () {
    expect((new SelectFilter('Status', 'status'))->withKey('state')->toArray(createNadotaRequest()))
        ->toMatchArray(['key' => 'state', 'filterKeys' => ['value' => 'state']])
        ->and(NumberFilter::make('Age', 'age')->range()->withKey('years')->getFilterKeys())
        ->toBe(['from' => 'years_from', 'to' => 'years_to']);
});

// --- request values ------------------------------------------------------------------------

it('treats a missing or empty filters parameter as no filters', function () {
    expect(FilterCriteria::requestValues(createNadotaRequest()))->toBe([])
        ->and(FilterCriteria::requestValues(createNadotaRequest(['filters' => null])))->toBe([])
        ->and(FilterCriteria::requestValues(createNadotaRequest(['filters' => ''])))->toBe([]);
});

it('rejects a filters parameter that is not an array with a validation error (FLT-008)', function () {
    expect(fn () => FilterCriteria::requestValues(createNadotaRequest(['filters' => 'abc'])))
        ->toThrow(\Illuminate\Validation\ValidationException::class);
});

it('normalises flat and nested range keys and passes single values through (FLT-002)', function () {
    $filters = [new SelectFilter('Status', 'status'), NumberFilter::make('Age', 'age')->range()];

    expect(FilterCriteria::normalize(['status' => 'draft', 'age_from' => '9'], $filters))
        ->toBe(['status' => 'draft', 'age' => ['start' => '9', 'end' => null]])
        ->and(FilterCriteria::normalize(['age' => ['from' => '9', 'to' => '12']], $filters))
        ->toBe(['age' => ['start' => '9', 'end' => '12']])
        ->and(FilterCriteria::normalize(['age_to' => '12', 'age' => ['from' => '9']], $filters))
        ->toBe(['age' => ['start' => '9', 'end' => '12']]);
});
