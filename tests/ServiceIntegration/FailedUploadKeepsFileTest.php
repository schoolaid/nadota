<?php

use Illuminate\Filesystem\LocalFilesystemAdapter;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use League\Flysystem\Filesystem;
use League\Flysystem\Local\LocalFilesystemAdapter as FlysystemLocalAdapter;
use League\Flysystem\Config;
use League\Flysystem\UnableToWriteFile;
use SchoolAid\Nadota\Http\Fields\DynamicField;
use SchoolAid\Nadota\Http\Fields\Field;
use SchoolAid\Nadota\Http\Fields\File;
use SchoolAid\Nadota\Http\Fields\Image;
use SchoolAid\Nadota\Http\Fields\Input;
use SchoolAid\Nadota\Http\Fields\MultiImage;
use SchoolAid\Nadota\Http\Fields\Signature;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;
use SchoolAid\Nadota\Http\Services\ResourceStoreService;
use SchoolAid\Nadota\Http\Services\ResourceUpdateService;
use SchoolAid\Nadota\Resource;
use SchoolAid\Nadota\Tests\Models\TestModel;

/*
 * An upload the disk does not store. Laravel's disks answer `false` (they only throw with
 * `'throw' => true`), and the fields did not look: the record kept the path of a file that was never
 * written, the save answered 200 and the file it replaced was deleted.
 */

const REFUSED_SIGNATURE_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

/** A real local disk that refuses every write (or only those whose path contains $only). */
function refuseUploads(bool $throws = false, ?string $only = null): void
{
    $root = Storage::disk('local')->path('');
    $adapter = new class($root, $only) extends FlysystemLocalAdapter
    {
        public function __construct(string $root, private ?string $only)
        {
            parent::__construct($root);
        }

        public function write(string $path, string $contents, Config $config): void
        {
            $this->refuse($path);
            parent::write($path, $contents, $config);
        }

        public function writeStream(string $path, $contents, Config $config): void
        {
            $this->refuse($path);
            parent::writeStream($path, $contents, $config);
        }

        private function refuse(string $path): void
        {
            if ($this->only === null || str_contains($path, $this->only)) {
                throw UnableToWriteFile::atLocation($path, 'refused');
            }
        }
    };

    Storage::set('local', new LocalFilesystemAdapter(new Filesystem($adapter), $adapter, ['root' => $root, 'throw' => $throws]));
}

/** @param array<int, Field> $fields */
function refusedUploadResource(array $fields): Resource
{
    return new class($fields) extends Resource
    {
        public string $model = TestModel::class;

        public function __construct(private array $testFields)
        {
            parent::__construct();
        }

        public function fields(NadotaRequest $request): array
        {
            return [Input::make('Name', 'name'), ...$this->testFields];
        }
    };
}

/** @param array<int, Field> $fields */
function refusedUploadSave(array $fields, array $input, array $files, ?int $id = null): Closure
{
    $request = new NadotaRequest();
    $request->merge($input);
    foreach ($files as $key => $file) {
        $request->files->set($key, $file);
    }
    $request->setResource(refusedUploadResource($fields));

    return fn () => $id === null
        ? (new ResourceStoreService())->handle($request)
        : (new ResourceUpdateService())->handle($request, $id);
}

function refusedUploadErrors(Closure $save): array
{
    try {
        $response = $save();
    } catch (ValidationException $e) {
        return $e->status === 422 ? $e->errors() : ['status' => $e->status];
    }

    return ['answered' => $response?->getStatusCode()];
}

beforeEach(function () {
    Storage::fake('local');
    config(['filesystems.default' => 'local']);
    Exceptions::fake();
    // What NadotaServiceProvider::boot() does: the provider is not loaded in tests
    app('translator')->addNamespace('nadota', dirname(__DIR__, 2) . '/lang');
    Storage::disk('local')->put('docs/old.png', 'old');
    $this->model = TestModel::create(['name' => 'Before', 'description' => 'docs/old.png']);
    $this->refused = ['description' => [__('nadota::files.not_stored')]];
});

dataset('upload fields', [
    'File' => [fn () => File::make('Doc', 'description')->disk('local')->path('docs')],
    'Image' => [fn () => Image::make('Doc', 'description')->disk('local')->path('docs')],
    'storeAs()' => [fn () => File::make('Doc', 'description')->disk('local')->path('docs')->storeAs(fn () => 'new.png')],
    'storedAsUrl()' => [fn () => File::make('Doc', 'description')->disk('local')->path('docs')->storedAsUrl()],
    'store() that returns the disk answer' => [fn () => File::make('Doc', 'description')->disk('local')
        ->store(fn ($request, $model, $attribute) => $request->file($attribute)->store('docs', 'local'))],
    'over the old file' => [fn () => File::make('Doc', 'description')->disk('local')->path('docs')->storeAs(fn () => 'old.png')],
]);

it('keeps the record and its file, and says so, when the disk refuses the new one', function (Closure $field, bool $throws) {
    refuseUploads($throws);

    $errors = refusedUploadErrors(refusedUploadSave([$field()], ['name' => 'After'], ['description' => UploadedFile::fake()->image('new.png')], $this->model->id));

    expect($errors)->toBe($this->refused)
        ->and($this->model->fresh()->only('name', 'description'))->toBe(['name' => 'Before', 'description' => 'docs/old.png'])
        ->and(Storage::disk('local')->allFiles())->toBe(['docs/old.png']);
    Exceptions::assertReportedCount(1);
})->with('upload fields')->with(['the disk answers false' => false, 'the disk throws' => true]);

it('creates no record when the disk refuses its file', function () {
    refuseUploads();

    $errors = refusedUploadErrors(refusedUploadSave([File::make('Doc', 'description')->disk('local')], ['name' => 'New'], ['description' => UploadedFile::fake()->image('new.png')]));

    expect($errors)->toBe($this->refused)->and(TestModel::count())->toBe(1);
});

it('keeps the signature when the disk refuses the new one', function (bool $throws) {
    refuseUploads($throws);

    $errors = refusedUploadErrors(refusedUploadSave([Signature::make('Sign', 'description')->storeOnDisk('local', 'docs')], ['name' => 'After', 'description' => REFUSED_SIGNATURE_PNG], [], $this->model->id));

    expect($errors)->toBe($this->refused)
        ->and($this->model->fresh()->description)->toBe('docs/old.png')
        ->and(Storage::disk('local')->allFiles())->toBe(['docs/old.png']);
})->with([false, true]);

it('drops the images already stored when the disk refuses another of the same request', function () {
    $first = UploadedFile::fake()->image('a.png');
    $second = UploadedFile::fake()->image('b.png');
    refuseUploads(only: $second->hashName());
    $model = new TestModel();
    $model->mergeCasts(['description' => 'array']);
    $field = MultiImage::make('Photos', 'description')->disk('local')->path('docs');
    $request = NadotaRequest::create('/', 'POST', [], [], ['description' => [$first, $second]]);

    expect(refusedUploadErrors(fn () => $field->fill($request, $model)))->toBe($this->refused)
        ->and($model->description)->toBeNull();

    $field->discardPendingFiles();
    expect(Storage::disk('local')->allFiles())->toBe(['docs/old.png']);
});

it('drops the file another field already stored', function () {
    $name = UploadedFile::fake()->image('ok.png');
    refuseUploads(only: 'refused');

    $errors = refusedUploadErrors(refusedUploadSave([
        File::make('Other', 'name')->disk('local')->path('other'),
        File::make('Doc', 'description')->disk('local')->path('refused'),
    ], [], ['name' => $name, 'description' => UploadedFile::fake()->image('new.png')], $this->model->id));

    expect($errors)->toBe($this->refused)
        ->and($this->model->fresh()->only('name', 'description'))->toBe(['name' => 'Before', 'description' => 'docs/old.png'])
        ->and(Storage::disk('local')->allFiles())->toBe(['docs/old.png']);
});

it('answers in the language of the request', function (string $locale, string $text) {
    app()->setLocale($locale);
    refuseUploads();

    expect(refusedUploadErrors(refusedUploadSave([File::make('Doc', 'description')->disk('local')], ['name' => 'New'], ['description' => UploadedFile::fake()->image('new.png')])))
        ->toBe(['description' => [$text]]);
})->with([
    ['es', 'No se pudo guardar el archivo. Intenta otra vez.'],
    ['en', 'The file could not be saved. Try again.'],
]);

it('still takes null from a store() callback', function () {
    $field = File::make('Doc', 'description')->disk('local')->store(fn () => null);

    $response = refusedUploadSave([$field], ['name' => 'After'], ['description' => UploadedFile::fake()->image('new.png')], $this->model->id)();

    expect($response->getStatusCode())->toBe(200)->and($this->model->fresh()->description)->toBeNull();
});
