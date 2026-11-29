<?php

use SchoolAid\Nadota\Http\Fields\Status;
use SchoolAid\Nadota\Http\Filters\DefaultFilter;
use SchoolAid\Nadota\Mcp\QueryCatalog;

it('treats the SelectFilter Nadota gives a Status with options as the exact status filter', function () {
    $field = Status::make('State', 'state')->addStatus('open', 'Open')->addStatus('closed', 'Closed', 'red')->filterable();
    $catalog = app(QueryCatalog::class);

    expect($catalog->isExactStatus($field, $field->filters()[0]))->toBeTrue()
        ->and($catalog->isExactStatus($field, new DefaultFilter('State', 'state')))->toBeFalse();
});
