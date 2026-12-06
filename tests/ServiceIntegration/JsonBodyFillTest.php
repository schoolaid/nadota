<?php

/*
 * Fields read what they store with input(), so a JSON body counts the same however the request was
 * built. KeyValue and Password read it with Symfony's get(), which does not look at the JSON bag:
 * through HTTP it worked (Laravel copies the JSON into the form bag), but a NadotaRequest built
 * with a JSON body (a job, a test, an action calling the services) stored null or skipped the value.
 */

use Illuminate\Support\Facades\Hash;
use SchoolAid\Nadota\Http\Fields\Input;
use SchoolAid\Nadota\Http\Fields\KeyValue;
use SchoolAid\Nadota\Http\Fields\Password;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;
use SchoolAid\Nadota\Http\Services\ResourceStoreService;
use SchoolAid\Nadota\Http\Services\ResourceUpdateService;
use SchoolAid\Nadota\Resource;
use SchoolAid\Nadota\Tests\Models\TestModel;

function jsonFillResource(array $fields): Resource
{
    return new class($fields) extends Resource
    {
        public string $model = TestModel::class;

        public function __construct(private array $extra)
        {
            parent::__construct();
        }

        public function fields(NadotaRequest $request): array
        {
            return [Input::make('Name', 'name')->required(), ...$this->extra];
        }
    };
}

function jsonFillRequest(string $method, array $data, Resource $resource): NadotaRequest
{
    $request = NadotaRequest::create('/x', $method, [], [], [], ['CONTENT_TYPE' => 'application/json'], json_encode($data));
    $request->setResource($resource);

    return $request;
}

it('stores a KeyValue sent in a JSON body', function () {
    $resource = jsonFillResource([KeyValue::make('Metadata', 'metadata')->nullable()]);

    $response = (new ResourceStoreService())->handle(jsonFillRequest('POST', ['name' => 'j', 'metadata' => ['color' => 'red']], $resource));

    expect($response->getStatusCode())->toBe(201)
        ->and(TestModel::where('name', 'j')->first()->metadata)->toBe(['color' => 'red']);
});

it('updates a KeyValue sent in a JSON body', function () {
    $model = TestModel::create(['name' => 'j', 'metadata' => ['color' => 'blue']]);
    $resource = jsonFillResource([KeyValue::make('Metadata', 'metadata')->nullable()]);

    $response = (new ResourceUpdateService())->handle(jsonFillRequest('PUT', ['name' => 'j', 'metadata' => ['color' => 'red', 'size' => 'L']], $resource), $model->id);

    expect($response->getStatusCode())->toBe(200)
        ->and($model->fresh()->metadata)->toBe(['color' => 'red', 'size' => 'L']);
});

it('hashes a Password sent in a JSON body', function () {
    $model = TestModel::create(['name' => 'p', 'description' => Hash::make('old-secret')]);
    $resource = jsonFillResource([Password::make('Password', 'description')]);

    $response = (new ResourceUpdateService())->handle(jsonFillRequest('PUT', ['name' => 'p', 'description' => 'new-secret-123'], $resource), $model->id);

    expect($response->getStatusCode())->toBe(200)
        ->and(Hash::check('new-secret-123', $model->fresh()->description))->toBeTrue();
});
