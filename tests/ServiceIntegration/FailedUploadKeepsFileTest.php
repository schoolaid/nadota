<?php

use Illuminate\Filesystem\LocalFilesystemAdapter;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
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

afterEach(fn () => TestModel::flushEventListeners());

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

it('keeps the new file stored over the old one when the column holds its url', function (Closure $field, bool $laterFailure) {
    $this->model->update(['description' => Storage::disk('local')->url('docs/old.png')]);
    TestModel::saved(fn () => $laterFailure ? throw new RuntimeException('later') : null);

    $response = refusedUploadSave([$field()], ['name' => 'After'], ['description' => UploadedFile::fake()->createWithContent('new.png', 'new')], $this->model->id)();

    expect($response->getStatusCode())->toBe($laterFailure ? 500 : 200)
        ->and(Storage::disk('local')->allFiles())->toBe(['docs/old.png'])
        ->and(Storage::disk('local')->get('docs/old.png'))->toBe('new');
})->with([
    'storeAs()' => [fn () => File::make('Doc', 'description')->disk('local')->path('docs')->storeAs(fn () => 'old.png')->storedAsUrl()],
    'a path with a slash' => [fn () => File::make('Doc', 'description')->disk('local')->path('/docs')->storeAs(fn () => 'old.png')->storedAsUrl()],
    'store()' => [fn () => File::make('Doc', 'description')->disk('local')->storedAsUrl()
        ->store(fn ($request, $model, $attribute) => $request->file($attribute)->storeAs('docs', 'old.png', 'local'))],
])->with(['saved' => false, 'rolled back' => true]);

it('does not delete a file that was already there when a later step fails', function () {
    Storage::disk('local')->put('docs/other-record.png', 'other');
    TestModel::saved(fn () => throw new RuntimeException('later'));

    $response = refusedUploadSave([File::make('Doc', 'description')->disk('local')->path('docs')->storeAs(fn () => 'other-record.png')],
        ['name' => 'New'], ['description' => UploadedFile::fake()->createWithContent('new.png', 'new')])();

    expect($response->getStatusCode())->toBe(500)->and(Storage::disk('local')->get('docs/other-record.png'))->toBe('new');
    expect(Storage::disk('local')->allFiles())->toBe(['docs/old.png', 'docs/other-record.png']);
});

it('keeps the old file when a model event cancels the save', function () {
    TestModel::updating(fn () => false);

    refusedUploadSave([File::make('Doc', 'description')->disk('local')->path('docs')], ['name' => 'After'], ['description' => UploadedFile::fake()->image('new.png')], $this->model->id)();

    expect($this->model->fresh()->description)->toBe('docs/old.png')
        ->and(Storage::disk('local')->allFiles())->toBe(['docs/old.png']);
});

it('keeps the new file when something fails after the commit', function () {
    TestModel::saved(fn () => DB::afterCommit(fn () => throw new RuntimeException('queue down')));

    $response = refusedUploadSave([File::make('Doc', 'description')->disk('local')->path('docs')], ['name' => 'After'], ['description' => UploadedFile::fake()->image('new.png')], $this->model->id)();

    expect($response->getStatusCode())->toBe(500)
        ->and($this->model->fresh()->name)->toBe('After')
        ->and(Storage::disk('local')->allFiles())->toBe([$this->model->fresh()->description]);
});

it('finishes the save when deleteUsing() fails, and the other fields still delete theirs', function () {
    Storage::disk('local')->put('docs/name.png', 'old');
    $this->model->update(['name' => 'docs/name.png']);

    $response = refusedUploadSave([
        File::make('Doc', 'description')->disk('local')->path('docs')->deleteUsing(fn () => throw new RuntimeException('no')),
        File::make('Other', 'name')->disk('local')->path('docs'),
    ], [], ['description' => UploadedFile::fake()->image('a.png'), 'name' => UploadedFile::fake()->image('b.png')], $this->model->id)();

    expect($response->getStatusCode())->toBe(200);
    Storage::disk('local')->assertMissing('docs/name.png');
    Exceptions::assertReported(RuntimeException::class);
});

it('keeps the signature when the new one cannot be read', function () {
    $errors = refusedUploadErrors(refusedUploadSave([Signature::make('Sign', 'description')->storeOnDisk('local', 'docs')],
        ['name' => 'After', 'description' => 'data:image/png;base64'], [], $this->model->id));

    expect($errors)->toBe(['description' => [__('nadota::files.not_readable')]])
        ->and($this->model->fresh()->description)->toBe('docs/old.png')
        ->and(Storage::disk('local')->allFiles())->toBe(['docs/old.png']);
});

it('stores an svg signature on the disk', function () {
    refusedUploadSave([Signature::make('Sign', 'description')->svg()->storeOnDisk('local', 'docs')],
        ['name' => 'After', 'description' => 'data:image/svg+xml;base64,' . base64_encode('<svg/>')], [], $this->model->id)();

    expect(Storage::disk('local')->get($this->model->fresh()->description))->toBe('<svg/>');
});

it('answers on the field through a DynamicField too', function (Closure $inner, array $input, array $files) {
    refuseUploads();
    $field = DynamicField::make('Value', 'description')->basedOn('name')->types(['After' => $inner()]);

    expect(refusedUploadErrors(refusedUploadSave([$field], ['name' => 'After', ...$input], $files, $this->model->id)))->toBe($this->refused)
        ->and($this->model->fresh()->description)->toBe('docs/old.png')
        ->and(Storage::disk('local')->allFiles())->toBe(['docs/old.png']);
})->with([
    'File' => [fn () => File::make('Value', 'description')->disk('local'), [], fn () => ['description' => UploadedFile::fake()->image('new.png')]],
    'Signature' => [fn () => Signature::make('Value', 'description')->storeOnDisk('local', 'docs'), ['description' => REFUSED_SIGNATURE_PNG], fn () => []],
]);

it('drops what a DynamicField stored when a later step fails', function () {
    TestModel::saved(fn () => throw new RuntimeException('later'));
    $field = DynamicField::make('Value', 'description')->basedOn('name')->types(['After' => File::make('Value', 'description')->disk('local')]);

    $response = refusedUploadSave([$field], ['name' => 'After'], ['description' => UploadedFile::fake()->image('new.png')], $this->model->id)();

    expect($response->getStatusCode())->toBe(500)->and(Storage::disk('local')->allFiles())->toBe(['docs/old.png']);
});

it('keeps the new file when an observer saves the record itself and cancels the save', function () {
    TestModel::updating(function (TestModel $model) {
        $model->saveQuietly();

        return false;
    });

    refusedUploadSave([File::make('Doc', 'description')->disk('local')->path('docs')], ['name' => 'After'], ['description' => UploadedFile::fake()->image('new.png')], $this->model->id)();

    expect($this->model->fresh()->name)->toBe('After');
    Storage::disk('local')->assertExists($this->model->fresh()->description);
});

it('saves a model whose save() returns nothing', function () {
    $resource = refusedUploadResource([File::make('Doc', 'description')->disk('local')->path('docs')]);
    $resource->model = VoidSaveModel::class;
    $request = new NadotaRequest();
    $request->merge(['name' => 'After']);
    $request->files->set('description', UploadedFile::fake()->image('new.png'));
    $request->setResource($resource);

    $response = (new ResourceUpdateService())->handle($request, $this->model->id);

    expect($response->getStatusCode())->toBe(200)
        ->and(Storage::disk('local')->allFiles())->toBe([$this->model->fresh()->description]);
});

it('keeps the old file when a hook undoes the transaction and fails, or the commit itself fails', function (Closure $fail) {
    $fail();

    refusedUploadErrors(refusedUploadSave([File::make('Doc', 'description')->disk('local')->path('docs')], ['name' => 'After'], ['description' => UploadedFile::fake()->image('new.png')], $this->model->id));

    expect(Storage::disk('local')->allFiles())->toBe(['docs/old.png']);
})->with([
    'hook' => [fn () => TestModel::saved(function () {
        DB::rollBack();
        throw new RuntimeException('undone');
    })],
    'commit' => [function () {
        $manager = Mockery::mock(DB::getFacadeRoot())->makePartial();
        $manager->shouldReceive('commit')->andThrow(new RuntimeException('commit failed'));
        DB::swap($manager);
    }],
]);

class VoidSaveModel extends TestModel
{
    protected $table = 'test_models';

    public function save(array $options = [])
    {
        parent::save($options);
    }
}
