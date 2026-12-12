<?php

/*
 * Regressions found by the QA review of feat/nadota-auditoria (B1, B2, B2-bis, B5, B7, and its notes: nested keys), through the real
 * store and update services.
 */

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use SchoolAid\Nadota\Http\Fields\ArrayField;
use SchoolAid\Nadota\Http\Fields\DateTime;
use SchoolAid\Nadota\Http\Fields\File;
use SchoolAid\Nadota\Http\Fields\Input;
use SchoolAid\Nadota\Http\Fields\KeyValue;
use SchoolAid\Nadota\Http\Fields\Radio;
use SchoolAid\Nadota\Http\Fields\Select;
use SchoolAid\Nadota\Http\Fields\Signature;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;
use SchoolAid\Nadota\Http\Services\ResourceStoreService;
use SchoolAid\Nadota\Http\Services\ResourceUpdateService;
use SchoolAid\Nadota\Resource;
use SchoolAid\Nadota\Tests\Models\TestModel;

function qaPersistResource(array $extra): Resource
{
    return new class($extra) extends Resource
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

function qaPersistRequest(array $data, Resource $resource, string $method = 'POST'): NadotaRequest
{
    $request = new NadotaRequest();
    $request->setMethod($method);
    $request->merge($data);
    $request->setResource($resource);

    return $request;
}

function qaSignatureField(): Signature
{
    return Signature::make('Signature', 'description')->storeOnDisk('qa-sig', 'signatures');
}

// --- B1: Signature on disk only keeps the path it already stores -------------------------------

it('ignores a disk path a client sends to a disk Signature instead of storing it (QA B1)', function () {
    Storage::fake('qa-sig');
    Storage::disk('qa-sig')->put('other-school/secret.pdf', 'secret');
    Storage::disk('qa-sig')->put('signatures/mine.png', 'mine');
    $model = TestModel::create(['name' => 'e', 'description' => 'signatures/mine.png']);

    $response = (new ResourceUpdateService())->handle(
        qaPersistRequest(['name' => 'e', 'description' => 'other-school/secret.pdf'], qaPersistResource([qaSignatureField()]), 'PATCH'),
        $model->id
    );

    expect($response->getStatusCode())->toBe(200)
        ->and($model->fresh()->description)->toBe('signatures/mine.png');
});

it('never deletes a file the Signature did not store when it is cleared (QA B1)', function () {
    Storage::fake('qa-sig');
    Storage::disk('qa-sig')->put('other-school/secret.pdf', 'secret');
    $model = TestModel::create(['name' => 'e']);

    (new ResourceUpdateService())->handle(
        qaPersistRequest(['name' => 'e', 'description' => 'other-school/secret.pdf'], qaPersistResource([qaSignatureField()]), 'PATCH'),
        $model->id
    );
    (new ResourceUpdateService())->handle(
        qaPersistRequest(['name' => 'e', 'description' => 'clear'], qaPersistResource([qaSignatureField()]), 'PATCH'),
        $model->id
    );

    expect(Storage::disk('qa-sig')->exists('other-school/secret.pdf'))->toBeTrue()
        ->and($model->fresh()->description)->toBeNull();
});

it('keeps the stored path a form sends back unchanged, and clears it on request (QA B1)', function () {
    Storage::fake('qa-sig');
    Storage::disk('qa-sig')->put('signatures/mine.png', 'mine');
    $model = TestModel::create(['name' => 'e', 'description' => 'signatures/mine.png']);

    (new ResourceUpdateService())->handle(
        qaPersistRequest(['name' => 'e', 'description' => 'signatures/mine.png'], qaPersistResource([qaSignatureField()]), 'PATCH'),
        $model->id
    );

    expect($model->fresh()->description)->toBe('signatures/mine.png')
        ->and(Storage::disk('qa-sig')->exists('signatures/mine.png'))->toBeTrue();

    (new ResourceUpdateService())->handle(
        qaPersistRequest(['name' => 'e', 'description' => 'clear'], qaPersistResource([qaSignatureField()]), 'PATCH'),
        $model->id
    );

    expect($model->fresh()->description)->toBeNull()
        ->and(Storage::disk('qa-sig')->exists('signatures/mine.png'))->toBeFalse();
});

// --- B2: exclude_* rules keep the attribute out of the save ----------------------------------

it('keeps an attribute excluded by exclude_if out of the save, and validates it otherwise (QA B2)', function () {
    $resource = fn () => qaPersistResource([
        Input::make('Email', 'email'),
        Input::make('Desc', 'description')->rules(['exclude_if:email,skip@x.com', 'required', 'max:3']),
    ]);

    $skipped = (new ResourceStoreService())->handle(qaPersistRequest(['name' => 'f', 'email' => 'skip@x.com', 'description' => 'way too long, never validated'], $resource()));
    $checked = (new ResourceStoreService())->handle(qaPersistRequest(['name' => 'g', 'email' => 'keep@x.com', 'description' => 'way too long'], $resource()));

    expect($skipped->getStatusCode())->toBe(201)
        ->and(TestModel::where('name', 'f')->first()->description)->toBeNull()
        ->and($checked->getStatusCode())->toBe(422)
        ->and(TestModel::where('name', 'g')->exists())->toBeFalse();
});

it('keeps an attribute excluded by exclude_unless out of an update (QA B2)', function () {
    $model = TestModel::create(['name' => 'h', 'description' => 'old']);
    $resource = qaPersistResource([
        Input::make('Email', 'email'),
        Input::make('Desc', 'description')->rules(['exclude_unless:email,edit@x.com', 'max:3']),
    ]);

    $response = (new ResourceUpdateService())->handle(
        qaPersistRequest(['name' => 'h', 'email' => 'other@x.com', 'description' => 'never stored'], $resource, 'PUT'),
        $model->id
    );

    expect($response->getStatusCode())->toBe(200)
        ->and($model->fresh()->description)->toBe('old');
});

// --- B2-bis: an excluded attribute sent in the query string is not stored either -------------

/**
 * A real request: the attribute the rule excludes goes in the query string, the rest in a JSON
 * or form body, the way a client builds it.
 */
function qaQueryRequest(string $method, string $body, array $data, string $query, Resource $resource): NadotaRequest
{
    $uri = '/x?' . http_build_query(['description' => $query]);
    $request = $body === 'json'
        ? NadotaRequest::create($uri, $method, [], [], [], ['CONTENT_TYPE' => 'application/json'], json_encode($data))
        : NadotaRequest::create($uri, $method, $data);
    $request->setResource($resource);

    return $request;
}

function qaExcludeUnlessResource(): Resource
{
    return qaPersistResource([
        Input::make('Email', 'email'),
        Input::make('Desc', 'description')->rules(['exclude_unless:email,edit@x.com', 'max:3']),
    ]);
}

it('keeps an excluded attribute sent in the query string out of a store (QA B2-bis)', function (string $body) {
    $request = qaQueryRequest('POST', $body, ['name' => 'q', 'email' => 'other@x.com'], 'never stored, way too long', qaExcludeUnlessResource());

    $response = (new ResourceStoreService())->handle($request);

    expect($response->getStatusCode())->toBe(201)
        ->and(TestModel::where('name', 'q')->first()->description)->toBeNull();
})->with(['json', 'form']);

it('keeps an excluded attribute sent in the query string out of an update (QA B2-bis)', function (string $body) {
    $model = TestModel::create(['name' => 'q', 'description' => 'old']);
    $request = qaQueryRequest('PUT', $body, ['name' => 'q', 'email' => 'other@x.com'], 'never stored, way too long', qaExcludeUnlessResource());

    $response = (new ResourceUpdateService())->handle($request, $model->id);

    expect($response->getStatusCode())->toBe(200)
        ->and($model->fresh()->description)->toBe('old');
})->with(['json', 'form']);

it('still validates a query-string value the rule does not exclude (QA B2-bis)', function (string $body) {
    $model = TestModel::create(['name' => 'q', 'description' => 'old']);
    $tooLong = qaQueryRequest('PUT', $body, ['name' => 'q', 'email' => 'edit@x.com'], 'way too long', qaExcludeUnlessResource());
    $fits = qaQueryRequest('PUT', $body, ['name' => 'q', 'email' => 'edit@x.com'], 'new', qaExcludeUnlessResource());

    expect((new ResourceUpdateService())->handle($tooLong, $model->id)->getStatusCode())->toBe(422)
        ->and($model->fresh()->description)->toBe('old')
        ->and((new ResourceUpdateService())->handle($fits, $model->id)->getStatusCode())->toBe(200)
        ->and($model->fresh()->description)->toBe('new');
})->with(['json', 'form']);

it('keeps an excluded file upload out of a store (QA B2-bis)', function () {
    Storage::fake('local');
    $resource = qaPersistResource([
        Input::make('Email', 'email'),
        File::make('Document', 'description')->disk('local')->rules(['exclude_unless:email,edit@x.com']),
    ]);
    $request = NadotaRequest::create('/x', 'POST', ['name' => 'u', 'email' => 'other@x.com'], [], [
        'description' => UploadedFile::fake()->create('doc.pdf', 10, 'application/pdf'),
    ]);
    $request->setResource($resource);

    $response = (new ResourceStoreService())->handle($request);

    expect($response->getStatusCode())->toBe(201)
        ->and(TestModel::where('name', 'u')->first()->description)->toBeNull()
        ->and(Storage::disk('local')->allFiles())->toBe([]);
});

// --- exclude_* on a nested key: only that key is left out of the save ------------------------
// (QA note of the B2-bis review: dropExcludedInputs() skipped the rule keys with a dot.)

function qaNestedExcludeResource(): Resource
{
    return qaPersistResource([
        Input::make('Email', 'email'),
        KeyValue::make('Metadata', 'metadata')->nullable()
            ->keyRules('discount', ['exclude_unless:email,edit@x.com', 'integer', 'max:10']),
    ]);
}

function qaItemExcludeResource(): Resource
{
    return qaPersistResource([
        Input::make('Email', 'email'),
        ArrayField::make('Items', 'metadata')->nullable()->itemRules(['exclude_unless:email,edit@x.com', 'max:3']),
    ]);
}

it('keeps a nested key an exclude_* rule drops out of a store, and stores the other keys', function () {
    $response = (new ResourceStoreService())->handle(qaPersistRequest([
        'name' => 'n',
        'email' => 'other@x.com',
        'metadata' => ['discount' => '99', 'color' => 'red'],
    ], qaNestedExcludeResource()));

    expect($response->getStatusCode())->toBe(201)
        ->and(TestModel::where('name', 'n')->first()->metadata)->toBe(['color' => 'red']);
});

it('keeps the stored value of a nested key an exclude_* rule drops out of an update (QA B1 of v2.1.2)', function () {
    $model = TestModel::create(['name' => 'n', 'metadata' => ['discount' => 5]]);

    $response = (new ResourceUpdateService())->handle(qaPersistRequest([
        'name' => 'n',
        'email' => 'other@x.com',
        'metadata' => ['discount' => '99', 'color' => 'red'],
    ], qaNestedExcludeResource(), 'PUT'), $model->id);

    expect($response->getStatusCode())->toBe(200)
        ->and($model->fresh()->metadata)->toEqual(['discount' => 5, 'color' => 'red']);
});

it('keeps the stored list when an exclude_* item rule drops items out of an update (QA B1 of v2.1.2)', function () {
    $model = TestModel::create(['name' => 'l', 'metadata' => ['old']]);

    $response = (new ResourceUpdateService())->handle(qaPersistRequest([
        'name' => 'l',
        'email' => 'other@x.com',
        'metadata' => ['way too long'],
    ], qaItemExcludeResource(), 'PUT'), $model->id);

    expect($response->getStatusCode())->toBe(200)
        ->and($model->fresh()->metadata)->toBe(['old']);
});

it('keeps the items an exclude_* item rule drops out of the save (wildcard rules)', function () {
    $response = (new ResourceStoreService())->handle(qaPersistRequest([
        'name' => 't',
        'email' => 'other@x.com',
        'metadata' => ['way too long', 'also too long'],
    ], qaItemExcludeResource()));
    $checked = (new ResourceStoreService())->handle(qaPersistRequest([
        'name' => 'c',
        'email' => 'edit@x.com',
        'metadata' => ['ok', 'way too long'],
    ], qaItemExcludeResource()));
    $fits = (new ResourceStoreService())->handle(qaPersistRequest([
        'name' => 'f',
        'email' => 'edit@x.com',
        'metadata' => ['a', 'b'],
    ], qaItemExcludeResource()));

    expect($response->getStatusCode())->toBe(201)
        ->and(TestModel::where('name', 't')->first()->metadata ?? [])->toBe([])
        ->and($checked->getStatusCode())->toBe(422)
        ->and($fits->getStatusCode())->toBe(201)
        ->and(TestModel::where('name', 'f')->first()->metadata)->toBe(['a', 'b']);
});

it('still validates and stores a nested key the rule does not exclude', function () {
    $tooBig = qaPersistRequest(['name' => 'm', 'email' => 'edit@x.com', 'metadata' => ['discount' => '99']], qaNestedExcludeResource());
    $fits = qaPersistRequest(['name' => 'k', 'email' => 'edit@x.com', 'metadata' => ['discount' => '7', 'color' => 'red']], qaNestedExcludeResource());

    expect((new ResourceStoreService())->handle($tooBig)->getStatusCode())->toBe(422)
        ->and(TestModel::where('name', 'm')->exists())->toBeFalse()
        ->and((new ResourceStoreService())->handle($fits)->getStatusCode())->toBe(201)
        ->and(TestModel::where('name', 'k')->first()->metadata)->toEqual(['discount' => '7', 'color' => 'red']);
});

// --- B5: 0/1 options over a boolean cast accept the false/true the form sends back -------------

it('saves an unchanged edit of a 0/1 option field over a boolean column (QA B5)', function (string $class, mixed $sent, bool $stored) {
    $model = TestModel::create(['name' => 'd', 'is_active' => !$stored]);
    $resource = qaPersistResource([$class::make('Active', 'is_active')->options([0 => 'No', 1 => 'Yes'])]);

    $response = (new ResourceUpdateService())->handle(qaPersistRequest(['name' => 'd', 'is_active' => $sent], $resource, 'PUT'), $model->id);

    expect($response->getStatusCode())->toBe(200, json_encode($response->getData(true)))
        ->and($model->fresh()->is_active)->toBe($stored);
})->with([
    'Select false' => [Select::class, false, false],
    'Select true' => [Select::class, true, true],
    'Radio false' => [Radio::class, false, false],
    'Radio "1"' => [Radio::class, '1', true],
]);

it('still rejects a value outside the 0/1 options (QA B5)', function () {
    $model = TestModel::create(['name' => 'd', 'is_active' => false]);
    $resource = qaPersistResource([Select::make('Active', 'is_active')->options([0 => 'No', 1 => 'Yes'])]);

    $response = (new ResourceUpdateService())->handle(qaPersistRequest(['name' => 'd', 'is_active' => 2], $resource, 'PUT'), $model->id);

    expect($response->getStatusCode())->toBe(422);
});

// --- B7 / FLD-021: DateTime display formats through store ------------------------------------

it('stores midnight for a date-only display format (QA B7, FLD-021)', function () {
    $resource = qaPersistResource([DateTime::make('Published', 'published_at')->format('d/m/Y')]);

    $response = (new ResourceStoreService())->handle(qaPersistRequest(['name' => 'a', 'published_at' => '25/12/2025'], $resource));

    expect($response->getStatusCode())->toBe(201)
        ->and(TestModel::where('name', 'a')->first()->getRawOriginal('published_at'))->toBe('2025-12-25 00:00:00');
});

it('rejects an impossible date in the display format instead of rolling it over (QA B7, FLD-021)', function () {
    $resource = qaPersistResource([DateTime::make('Published', 'published_at')->format('d/m/Y H:i')]);

    $response = (new ResourceStoreService())->handle(qaPersistRequest(['name' => 'b', 'published_at' => '31/02/2025 10:00'], $resource));

    expect($response->getStatusCode())->toBe(422)
        ->and(TestModel::where('name', 'b')->exists())->toBeFalse();
});

it('stores a valid date in the display format with its time (QA B7, FLD-021)', function () {
    $resource = qaPersistResource([DateTime::make('Published', 'published_at')->format('d/m/Y H:i')]);

    $response = (new ResourceStoreService())->handle(qaPersistRequest(['name' => 'c', 'published_at' => '28/02/2025 10:30'], $resource));

    expect($response->getStatusCode())->toBe(201)
        ->and(TestModel::where('name', 'c')->first()->getRawOriginal('published_at'))->toBe('2025-02-28 10:30:00');
});
