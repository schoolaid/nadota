<?php

use SchoolAid\Nadota\Http\Fields\Input;
use SchoolAid\Nadota\Http\Fields\Number;
use SchoolAid\Nadota\Http\Fields\Toggle;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;
use SchoolAid\Nadota\Http\Services\ResourceStoreService;
use SchoolAid\Nadota\Http\Services\ResourceUpdateService;
use SchoolAid\Nadota\Tests\Fixtures\FixtureSchema;
use SchoolAid\Nadota\Tests\Fixtures\Models\Student;
use SchoolAid\Nadota\Tests\Fixtures\Resources\AdHocResource;
use SchoolAid\Nadota\Tests\Fixtures\Resources\StudentResource;

describe('resolve()', function () {
    it('returns the model attribute', function () {
        $value = Input::make('Name', 'name')->resolve(createNadotaRequest(), new Student(['name' => 'Ana']), null);

        expect($value)->toBe('Ana');
    });

    it('returns falsy model values untouched even when a default exists', function ($stored) {
        $model = new Student(['age' => $stored]);

        expect(Number::make('Age', 'age')->default(18)->resolve(createNadotaRequest(), $model, null))->toBe($stored);
    })->with([0, '', '0']);

    it('shows a null attribute as null even when a default exists: the default is for the create form', function () {
        $field = Input::make('Status', 'status')->default('draft');

        expect($field->resolve(createNadotaRequest(), new Student(['status' => null]), null))->toBeNull()
            ->and(Input::make('Status', 'status')->resolve(createNadotaRequest(), new Student(), null))->toBeNull();
    });

    it('lets a display callback win over the attribute and the default', function () {
        $resource = new StudentResource();
        $received = null;

        $field = Input::make('Name', 'name')
            ->default('unused')
            ->displayUsing(function ($model, $res) use (&$received) {
                $received = [$model, $res];

                return strtoupper($model->name);
            });

        $model = new Student(['name' => 'Ana']);

        expect($field->resolve(createNadotaRequest(), $model, $resource))->toBe('ANA')
            ->and($received[0])->toBe($model)
            ->and($received[1])->toBe($resource);
    });

    it('puts the resolved value in toArray only when a model is given', function () {
        $field = Input::make('Name', 'name');

        expect($field->toArray(createNadotaRequest()))->not->toHaveKey('value')
            ->and($field->toArray(createNadotaRequest(), new Student(['name' => 'Ana']))['value'])->toBe('Ana');
    });
});

describe('resolveForStore() / resolveForUpdate()', function () {
    it('passes a submitted value through', function (string $method) {
        $field = Input::make('Status', 'status')->default('draft');

        expect($field->{$method}(createNadotaRequest(), new Student(), null, 'enrolled'))->toBe('enrolled');
    })->with(['resolveForStore', 'resolveForUpdate']);

    it('replaces a null value with the default', function (string $method) {
        $field = Input::make('Status', 'status')->default('draft');

        expect($field->{$method}(createNadotaRequest(), new Student(), null, null))->toBe('draft');
    })->with(['resolveForStore', 'resolveForUpdate']);

    it('keeps null when there is no default', function (string $method) {
        expect(Input::make('Status', 'status')->{$method}(createNadotaRequest(), new Student(), null, null))->toBeNull();
    })->with(['resolveForStore', 'resolveForUpdate']);

    it('passes the request, model and resource to a default callback', function () {
        $request = createNadotaRequest();
        $model = new Student();
        $resource = new StudentResource();
        $received = null;

        Input::make('Status', 'status')
            ->default(function (...$args) use (&$received) {
                $received = $args;

                return 'computed';
            })
            ->resolveForStore($request, $model, $resource, null);

        expect($received)->toBe([$request, $model, $resource]);
    });

    it('keeps a submitted 0 or false instead of the default', function (string $method, mixed $submitted) {
        $field = Number::make('Age', 'age')->default(18);

        expect($field->{$method}(createNadotaRequest(), new Student(), null, $submitted))->toBe($submitted);
    })->with(['resolveForStore', 'resolveForUpdate'])->with([0, false]);

    it('keeps a submitted "0" string (it is not loosely equal to null)', function (string $method) {
        expect(Number::make('Age', 'age')->default(18)->{$method}(createNadotaRequest(), new Student(), null, '0'))->toBe('0');
    })->with(['resolveForStore', 'resolveForUpdate']);
});

describe('through the persist pipeline', function () {
    beforeEach(fn () => FixtureSchema::create());

    $request = function (array $fields, array $input): NadotaRequest {
        $request = createNadotaRequest($input);
        $request->setResource(AdHocResource::withFields($fields));

        return $request;
    };

    it('stores the default when the attribute is sent as null', function () use ($request) {
        (new ResourceStoreService())->handle($request(
            [Input::make('Name', 'name'), Input::make('Status', 'status')->default('draft')],
            ['name' => 'Ana', 'status' => null],
        ));

        expect(Student::first()->status)->toBe('draft');
    });

    it('stores the default when the attribute is omitted on store', function () use ($request) {
        (new ResourceStoreService())->handle($request(
            [Input::make('Name', 'name'), Input::make('Status', 'status')->default('draft')],
            ['name' => 'Ana'],
        ));

        expect(Student::first()->status)->toBe('draft');
    });

    it('leaves an attribute omitted on update untouched, default or not', function () use ($request) {
        $student = Student::create(['name' => 'Ana', 'status' => 'enrolled']);

        (new ResourceUpdateService())->handle($request(
            [Input::make('Name', 'name'), Input::make('Status', 'status')->default('draft')],
            ['name' => 'Ana'],
        ), $student->id);

        expect($student->fresh()->status)->toBe('enrolled');
    });

    it('stores a submitted 0 for a number field with a default', function () use ($request) {
        (new ResourceStoreService())->handle($request(
            [Input::make('Name', 'name'), Number::make('Age', 'age')->default(18)],
            ['name' => 'Ana', 'age' => 0],
        ));

        expect(Student::first()->age)->toBe(0);
    });

    it('lets a toggle with default(true) be switched off on update', function () use ($request) {
        $student = Student::create(['name' => 'Ana', 'is_active' => true]);

        (new ResourceUpdateService())->handle($request(
            [Input::make('Name', 'name'), Toggle::make('Active', 'is_active')->default(true)],
            ['name' => 'Ana', 'is_active' => false],
        ), $student->id);

        expect($student->fresh()->is_active)->toBeFalse();
    });
});

describe('fields that override resolve()', function () {
    // FieldResolveTrait::resolve() gives every field a display callback (TRT-005) and no
    // default fallback (FLD-015). These fields replace resolve() and must behave the same.
    dataset('resolve overrides', [
        'Select' => [fn () => \SchoolAid\Nadota\Http\Fields\Select::make('Status', 'status')->options(['draft' => 'Draft'])],
        'Status' => [fn () => \SchoolAid\Nadota\Http\Fields\Status::make('Status', 'status')],
        'Toggle' => [fn () => Toggle::make('Active', 'is_active')],
        'Checkbox' => [fn () => \SchoolAid\Nadota\Http\Fields\Checkbox::make('Terms', 'accept_terms')],
        'Date' => [fn () => \SchoolAid\Nadota\Http\Fields\Date::make('Birth', 'birth_date')],
        'DateTime' => [fn () => \SchoolAid\Nadota\Http\Fields\DateTime::make('Enrolled', 'enrolled_at')],
        'Time' => [fn () => \SchoolAid\Nadota\Http\Fields\Time::make('Class', 'class_time')],
        'Json' => [fn () => \SchoolAid\Nadota\Http\Fields\Json::make('Meta', 'meta')],
    ]);

    it('still honours a display callback', function ($field) {
        $field->displayUsing(fn () => 'computed');

        expect($field->resolve(createNadotaRequest(), new Student(), null))->toBe('computed');
    })->with('resolve overrides');

    it('shows a null column as null even with a default, like the trait (FLD-015)', function ($field) {
        $field->default('draft');

        expect($field->resolve(createNadotaRequest(), new Student(), null))->not->toBe('draft');
    })->with('resolve overrides');
});

describe('fill() and defaults', function () {
    it('stores the default of an attribute a create leaves out', function () {
        $model = new Student();

        Input::make('Status', 'status')->default('draft')->fill(createNadotaRequest(), $model);

        expect($model->status)->toBe('draft');
    });

    it('keeps a value the new model already holds over the default', function () {
        $model = new Student(['status' => 'set-by-hook']);

        Input::make('Status', 'status')->default('draft')->fill(createNadotaRequest(), $model);

        expect($model->status)->toBe('set-by-hook');
    });

    it('never defaults an attribute an update leaves out', function () {
        $model = new Student(['status' => null]);
        $model->exists = true;

        Input::make('Status', 'status')->default('draft')->fill(createNadotaRequest(), $model);

        expect($model->status)->toBeNull();
    });
});
