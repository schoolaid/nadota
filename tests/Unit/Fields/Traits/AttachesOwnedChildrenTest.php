<?php

use Illuminate\Support\Facades\DB;
use SchoolAid\Nadota\Http\Fields\Relations\HasMany;
use SchoolAid\Nadota\Tests\Fixtures\FixtureSchema;
use SchoolAid\Nadota\Tests\Fixtures\Models\Grade;

beforeEach(function () {
    FixtureSchema::create();
    HasMany::flushOrphanableCache();
});

afterEach(fn () => HasMany::flushOrphanableCache());

it('reads the owner column nullability from the schema once per connection, table and columns (HasMany-9)', function () {
    $grade = Grade::create(['name' => 'First']);
    $other = Grade::create(['name' => 'Second']);

    DB::enableQueryLog();

    $answers = [
        HasMany::childrenCanBeOrphaned($grade->students()),
        HasMany::childrenCanBeOrphaned($grade->students()),
        HasMany::childrenCanBeOrphaned($other->students()),
    ];

    $schemaQueries = collect(DB::getQueryLog())->filter(fn ($query) => str_contains($query['query'], 'table_xinfo') || str_contains(strtolower($query['query']), 'pragma'));

    expect($answers)->toBe([true, true, true])
        ->and($schemaQueries)->toHaveCount(1);
});
