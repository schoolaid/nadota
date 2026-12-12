<?php

/*
 * NadotaRequest::excludeInputPaths(): what an exclude_* rule left out is taken out of every
 * place the request reads it from, a parent left empty goes too, and the paths are remembered
 * for the fields (QA B1 of v2.1.2).
 */

use SchoolAid\Nadota\Http\Requests\NadotaRequest;

function excludeInputJsonRequest(array $body, array $query = []): NadotaRequest
{
    $uri = '/x' . ($query === [] ? '' : '?' . http_build_query($query));

    return NadotaRequest::create($uri, 'PUT', [], [], [], ['CONTENT_TYPE' => 'application/json'], json_encode($body));
}

it('takes the key out and keeps the rest of the parent value', function () {
    $request = excludeInputJsonRequest(['settings' => ['discount' => 99, 'color' => 'red']]);

    $request->excludeInputPaths([['settings', 'discount']]);

    expect($request->input('settings'))->toBe(['color' => 'red'])
        ->and($request->all())->toBe(['settings' => ['color' => 'red']]);
});

it('drops a parent the removal leaves empty, in every place the request reads it from', function () {
    $request = excludeInputJsonRequest(['name' => 'Ana'], ['settings' => ['discount' => '99']]);

    $request->excludeInputPaths([['settings', 'discount']]);

    expect($request->exists('settings'))->toBeFalse()
        ->and($request->query->all())->toBe([])
        ->and($request->all())->toBe(['name' => 'Ana']);
});

it('drops every ancestor the removal leaves empty, and only those', function () {
    $request = excludeInputJsonRequest(['a' => ['b' => ['c' => 1], 'd' => 2]]);

    $request->excludeInputPaths([['a', 'b', 'c']]);

    expect($request->input('a'))->toBe(['d' => 2]);
});

it('keeps an empty parent the client sent on its own', function () {
    $request = excludeInputJsonRequest(['settings' => [], 'skills' => ['php']]);

    $request->excludeInputPaths([['skills', '0']]);

    expect($request->exists('settings'))->toBeTrue()
        ->and($request->exists('skills'))->toBeFalse();
});

it('remembers the paths, relative to an attribute when one is given', function () {
    $request = excludeInputJsonRequest(['settings' => ['discount' => 1, 'color' => 'red'], 'meta' => ['tags' => ['x' => 1]]]);

    $request->excludeInputPaths([['settings', 'discount'], ['meta', 'tags', 'x']]);

    expect($request->excludedInputPaths())->toBe([['settings', 'discount'], ['meta', 'tags', 'x']])
        ->and($request->excludedInputPaths('settings'))->toBe([['discount']])
        ->and($request->excludedInputPaths('meta.tags'))->toBe([['x']])
        ->and($request->excludedInputPaths('set'))->toBe([])
        ->and($request->excludedInputPaths('skills'))->toBe([]);
});

it('replaces what a previous call remembered', function () {
    $request = excludeInputJsonRequest(['settings' => ['discount' => 1, 'color' => 'red']]);

    $request->excludeInputPaths([['settings', 'discount']]);
    $request->excludeInputPaths([]);

    expect($request->excludedInputPaths())->toBe([]);
});

it('keeps forgetInputPath() as it was: an emptied parent stays unless asked', function () {
    $request = excludeInputJsonRequest(['settings' => ['discount' => 1]]);

    $request->forgetInputPath(['settings', 'discount']);

    expect($request->exists('settings'))->toBeTrue()
        ->and($request->input('settings'))->toBe([])
        ->and($request->excludedInputPaths())->toBe([]);
});
