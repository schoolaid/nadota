<?php

use Illuminate\Support\Facades\Validator;
use SchoolAid\Nadota\Http\Fields\Enums\FieldType;
use SchoolAid\Nadota\Http\Fields\Percentage;
use SchoolAid\Nadota\Http\Filters\NumberFilter;
use SchoolAid\Nadota\Tests\Models\TestModel;

function percentageModel(mixed $percent): TestModel
{
    $model = new TestModel();
    $model->discount_percent = $percent;

    return $model;
}

it('is a percentage field rendered by the FieldPercentage component', function () {
    $field = Percentage::make('Descuento', 'discount_percent');

    expect($field)->toBeField()
        ->toHaveFieldAttribute('discount_percent')
        ->and($field->getType())->toBe(FieldType::PERCENTAGE->value)
        ->and($field->getType())->toBe('percentage')
        ->and($field->getComponent())->toBe('FieldPercentage');
});

it('reads its component from nadota.fields.percentage.component', function () {
    config(['nadota.fields.percentage.component' => 'MyPercentage']);

    expect(Percentage::make('Descuento', 'discount_percent')->getComponent())->toBe('MyPercentage');
});

it('defaults to 0–100, a 0.01 step and two decimals', function () {
    $data = Percentage::make('Descuento', 'discount_percent')->toArray(createNadotaRequest());

    expect($data['type'])->toBe('percentage')
        ->and($data['component'])->toBe('FieldPercentage')
        ->and($data['props'])->toBe(['min' => 0, 'max' => 100, 'step' => 0.01, 'decimals' => 2])
        ->and($data['rules'])->toBe(['nullable', 'numeric', 'min:0', 'max:100']);
});

it('sends the field of the contract example on the detail view', function () {
    $data = Percentage::make('Descuento', 'discount_percent')
        ->required()
        ->toArray(createNadotaRequest(), percentageModel('12.50'));

    expect(json_decode(json_encode($data), true))->toMatchArray([
        'key' => 'discount_percent',
        'label' => 'Descuento',
        'attribute' => 'discount_percent',
        'type' => 'percentage',
        'component' => 'FieldPercentage',
        'readonly' => false,
        'disabled' => false,
        'required' => true,
        'props' => ['min' => 0, 'max' => 100, 'step' => 0.01, 'decimals' => 2],
        'rules' => ['required', 'numeric', 'min:0', 'max:100'],
        'value' => 12.5,
    ])->and(json_encode($data['props']))->toBe('{"min":0,"max":100,"step":0.01,"decimals":2}');
});

it('exposes min, max, step and decimals when they are changed', function () {
    $data = Percentage::make('Comisión', 'commission')
        ->min(5)
        ->max(50.5)
        ->step(0.5)
        ->decimals(1)
        ->toArray(createNadotaRequest());

    expect($data['props'])->toBe(['min' => 5, 'max' => 50.5, 'step' => 0.5, 'decimals' => 1])
        ->and($data['rules'])->toBe(['nullable', 'numeric', 'min:5', 'max:50.5']);
});

it('leaves out the bound rule of a null min or max', function () {
    $data = Percentage::make('Crecimiento', 'growth')->min(null)->max(null)->toArray(createNadotaRequest());

    expect($data['props']['min'])->toBeNull()
        ->and($data['props']['max'])->toBeNull()
        ->and($data['rules'])->toBe(['nullable', 'numeric']);
});

it('drops nullable when required only on one context', function () {
    $field = Percentage::make('Descuento', 'discount_percent')->updateRules(['required']);

    expect($field->getRulesFor(true))->toBe(['numeric', 'min:0', 'max:100', 'required'])
        ->and($field->getRulesFor(false))->toBe(['nullable', 'numeric', 'min:0', 'max:100']);
});

it('resolves the stored value as a number', function (mixed $stored, mixed $expected) {
    expect(Percentage::make('Descuento', 'discount_percent')->resolve(createNadotaRequest(), percentageModel($stored), null))
        ->toBe($expected);
})->with([
    'decimal column string' => ['12.50', 12.5],
    'whole decimal string' => ['100.00', 100.0],
    'integer string' => ['12', 12],
    'float' => [12.5, 12.5],
    'integer' => [7, 7],
    'null' => [null, null],
]);

it('keeps a displayUsing() callback', function () {
    $field = Percentage::make('Descuento', 'discount_percent')->displayUsing(fn ($model) => 'custom');

    expect($field->resolve(createNadotaRequest(), percentageModel('12.50'), null))->toBe('custom');
});

it('validates numbers between min and max', function (mixed $value, bool $passes) {
    $field = Percentage::make('Descuento', 'discount_percent');

    $validator = Validator::make(['discount_percent' => $value], ['discount_percent' => $field->getRules()]);

    expect($validator->passes())->toBe($passes);
})->with([
    'decimal' => [12.5, true],
    'numeric string' => ['12.5', true],
    'zero' => [0, true],
    'hundred' => [100, true],
    'null' => [null, true],
    'empty string' => ['', true],
    'above max' => [150, false],
    'just above max' => [100.01, false],
    'negative' => [-1, false],
    'text' => ['ten', false],
]);

it('rejects null when required', function () {
    $field = Percentage::make('Descuento', 'discount_percent')->required();

    expect(Validator::make(['discount_percent' => null], ['discount_percent' => $field->getRules()])->fails())->toBeTrue();
});

it('fills the number as sent, without dividing it by 100', function (mixed $input, mixed $stored) {
    $model = new TestModel();

    Percentage::make('Descuento', 'discount_percent')->fill(createNadotaRequest(['discount_percent' => $input]), $model);

    expect($model->discount_percent)->toBe($stored);
})->with([
    'float' => [12.5, 12.5],
    'numeric string' => ['12.5', 12.5],
    'zero' => [0, 0],
    'hundred string' => ['100', 100],
    'null' => [null, null],
    'empty string' => ['', null],
]);

it('leaves the model untouched when the request does not send the attribute', function () {
    $model = percentageModel(30);

    Percentage::make('Descuento', 'discount_percent')->fill(createNadotaRequest(['other' => 1]), $model);

    expect($model->discount_percent)->toBe(30);
});

it('exports the value with its decimals and a percent sign', function (Percentage $field, mixed $value, ?string $expected) {
    expect($field->resolveForExport(createNadotaRequest(), percentageModel($value), null))->toBe($expected);
})->with([
    'two decimals' => [fn () => Percentage::make('Descuento', 'discount_percent')->decimals(2), 12.5, '12.50%'],
    'decimal column string' => [fn () => Percentage::make('Descuento', 'discount_percent'), '12.50', '12.50%'],
    'thousands' => [fn () => Percentage::make('Descuento', 'discount_percent')->max(null), 1234.5, '1,234.50%'],
    'no decimals' => [fn () => Percentage::make('Descuento', 'discount_percent')->decimals(0), 99.6, '100%'],
    'null' => [fn () => Percentage::make('Descuento', 'discount_percent'), null, null],
]);

it('filters like a Number: exact by default, a range with filterableRange()', function () {
    $exact = Percentage::make('Descuento', 'discount_percent')->filterable()->filters();
    $range = Percentage::make('Descuento', 'discount_percent')->filterableRange();

    expect($exact)->toHaveCount(1)
        ->and($exact[0])->toBeInstanceOf(NumberFilter::class)
        ->and($exact[0]->props()['isRange'])->toBeFalse()
        ->and($range->filters()[0])->toBeInstanceOf(NumberFilter::class)
        ->and($range->filters()[0]->props()['isRange'])->toBeTrue()
        ->and($range->getFilterKeys())->toBe(['from' => 'discount_percent_from', 'to' => 'discount_percent_to']);
});

it('is sortable on demand', function () {
    expect(Percentage::make('Descuento', 'discount_percent')->isSortable())->toBeFalse()
        ->and(Percentage::make('Descuento', 'discount_percent')->sortable()->isSortable())->toBeTrue();
});
