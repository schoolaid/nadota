<?php

use Illuminate\Support\Facades\Validator;
use SchoolAid\Nadota\Http\Fields\Radio;
use SchoolAid\Nadota\Tests\Models\TestModel;

it('can be instantiated', function () {
    $field = Radio::make('Status', 'status');
    
    expect($field)
        ->toBeField()
        ->toHaveFieldAttribute('status')
        ->and($field->fieldData->label)->toBe('Status');
});

it('has correct type and component', function () {
    $field = Radio::make('Status', 'status');
    
    expect($field->getType())->toBe('radio')
        ->and($field->getComponent())->toBe('FieldRadio');
});

it('can set options', function () {
    $field = Radio::make('Status', 'status')
        ->options(['active' => 'Active', 'inactive' => 'Inactive']);
    
    expect(protectedProperty($field, 'options'))->toBe(['active' => 'Active', 'inactive' => 'Inactive']);
});

it('can be made inline', function () {
    $field = Radio::make('Status', 'status')->inline();
    
    expect(protectedProperty($field, 'inline'))->toBeTrue();
});

it('can be made not inline', function () {
    $field = Radio::make('Status', 'status')->inline(false);
    
    expect(protectedProperty($field, 'inline'))->toBeFalse();
});

it('formats options correctly', function () {
    $field = Radio::make('Status', 'status')
        ->options(['active' => 'Active', 'inactive' => 'Inactive']);
    
    $request = createNadotaRequest();
    $array = $field->toArray($request, null, null);
    
    expect($array['props']['options'])->toBeArray()
        ->and($array['props']['options'][0])->toHaveKey('value', 'active')
        ->and($array['props']['options'][0])->toHaveKey('label', 'Active')
        ->and($array['props']['options'][1])->toHaveKey('value', 'inactive')
        ->and($array['props']['options'][1])->toHaveKey('label', 'Inactive');
});

it('resolves value from model', function () {
    $model = TestModel::factory()->make(['name' => 'active']);
    $field = Radio::make('Status', 'name')
        ->options(['active' => 'Active', 'inactive' => 'Inactive']);
    
    $request = createNadotaRequest();
    $value = $field->resolve($request, $model, null);
    
    expect($value)->toBe('active');
});

it('can be made sortable', function () {
    $field = Radio::make('Status', 'status')->sortable();
    
    expect($field->isSortable())->toBeTrue();
});

it('can be made filterable', function () {
    $field = Radio::make('Status', 'status')->filterable();
    
    expect($field->isFilterable())->toBeTrue();
});

it('serializes to array correctly', function () {
    $model = TestModel::factory()->make(['name' => 'active']);
    $field = Radio::make('Status', 'name')
        ->options(['active' => 'Active', 'inactive' => 'Inactive'])
        ->inline()
        ->sortable()
        ->filterable();
    
    $request = createNadotaRequest();
    $array = $field->toArray($request, $model, null);
    
    expect($array)
        ->toHaveKey('label', 'Status')
        ->toHaveKey('attribute', 'name')
        ->toHaveKey('type', 'radio')
        ->toHaveKey('component', 'FieldRadio')
        ->toHaveKey('value', 'active')
        ->toHaveKey('props')
        ->toHaveKey('sortable', true)
        ->toHaveKey('filterable', true);
        
    expect($array['props'])
        ->toHaveKey('options')
        ->toHaveKey('inline', true);
});

it('is not inline and has no options by default', function () {
    expect(Radio::make('Gender', 'gender')->toArray(createNadotaRequest())['props'])->toBe(['options' => [], 'inline' => false]);
});

it('keeps integer option values', function () {
    $options = Radio::make('Level', 'level')->options([1 => 'One', 2 => 'Two'])->toArray(createNadotaRequest())['props']['options'];

    expect($options)->toBe([['value' => 1, 'label' => 'One'], ['value' => 2, 'label' => 'Two']]);
});

it('rejects a value that is not one of the options', function () {
    $field = Radio::make('Gender', 'gender')->options(['f' => 'Female', 'm' => 'Male']);

    expect(Validator::make(['gender' => 'zz'], ['gender' => $field->getRules()])->fails())->toBeTrue();
})->skip('ISSUE FLD-023: option based fields (Select, Radio, CheckboxList, Status) add no in: rule');
