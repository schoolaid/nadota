<?php

use Illuminate\Support\Facades\Validator;
use SchoolAid\Nadota\Http\Fields\ArrayField;
use SchoolAid\Nadota\Tests\Models\TestModel;

/** Mirrors ProcessesFields::buildValidationRules(): the field rules plus any nested ones. */
function arrayFieldRules(ArrayField $field): array
{
    $rules = [$field->getAttribute() => $field->getRules()];

    return method_exists($field, 'getNestedRules') ? $rules + $field->getNestedRules() : $rules;
}

it('can be instantiated', function () {
    $field = ArrayField::make('Numbers', 'numbers');

    expect($field)
        ->toBeField()
        ->toHaveFieldAttribute('numbers')
        ->and($field->getName())->toBe('Numbers');
});

it('can set value type', function () {
    $field = ArrayField::make('Numbers', 'numbers')
        ->valueType('integer');

    $request = createNadotaRequest();
    $array = $field->toArray($request, null, null);

    expect($array['props']['valueType'])->toBe('integer');
});

it('has shortcut for strings', function () {
    $field = ArrayField::make('Tags', 'tags')->strings();

    $request = createNadotaRequest();
    $array = $field->toArray($request, null, null);

    expect($array['props']['valueType'])->toBe('string');
});

it('has shortcut for numbers', function () {
    $field = ArrayField::make('Scores', 'scores')->numbers();

    $request = createNadotaRequest();
    $array = $field->toArray($request, null, null);

    expect($array['props']['valueType'])->toBe('number');
});

it('has shortcut for integers', function () {
    $field = ArrayField::make('IDs', 'ids')->integers();

    $request = createNadotaRequest();
    $array = $field->toArray($request, null, null);

    expect($array['props']['valueType'])->toBe('integer');
});

it('has shortcut for emails', function () {
    $field = ArrayField::make('Emails', 'emails')->emails();

    $request = createNadotaRequest();
    $array = $field->toArray($request, null, null);

    expect($array['props']['valueType'])->toBe('email')
        ->and($array['props']['itemRules'])->toContain('email');
});

it('has shortcut for urls', function () {
    $field = ArrayField::make('Links', 'links')->urls();

    $request = createNadotaRequest();
    $array = $field->toArray($request, null, null);

    expect($array['props']['valueType'])->toBe('url')
        ->and($array['props']['itemRules'])->toContain('url');
});

it('can allow or disallow duplicates', function () {
    $field = ArrayField::make('Numbers', 'numbers')
        ->allowDuplicates(false);

    $request = createNadotaRequest();
    $array = $field->toArray($request, null, null);

    expect($array['props']['allowDuplicates'])->toBeFalse();
});

it('has unique shortcut', function () {
    $field = ArrayField::make('Numbers', 'numbers')->unique();

    $request = createNadotaRequest();
    $array = $field->toArray($request, null, null);

    expect($array['props']['allowDuplicates'])->toBeFalse();
});

it('can set minimum items', function () {
    $field = ArrayField::make('Tags', 'tags')->min(3);

    $request = createNadotaRequest();
    $array = $field->toArray($request, null, null);

    expect($array['props']['minItems'])->toBe(3);
});

it('can set maximum items', function () {
    $field = ArrayField::make('Tags', 'tags')->max(10);

    $request = createNadotaRequest();
    $array = $field->toArray($request, null, null);

    expect($array['props']['maxItems'])->toBe(10);
});

it('can set fixed length', function () {
    $field = ArrayField::make('Coordinates', 'coords')->length(2);

    $request = createNadotaRequest();
    $array = $field->toArray($request, null, null);

    expect($array['props']['minItems'])->toBe(2)
        ->and($array['props']['maxItems'])->toBe(2);
});

it('can turn off reordering the items', function () {
    $field = ArrayField::make('Numbers', 'numbers')
        ->reorderable(false);

    $request = createNadotaRequest();
    $array = $field->toArray($request, null, null);

    expect($array['props']['reorderable'])->toBeFalse()
        ->and($array['props']['sortable'])->toBeFalse()
        ->and($array['sortable'])->toBeFalse();
});

it('makes the column sortable on the index without touching reordering', function () {
    $array = ArrayField::make('Numbers', 'numbers')->sortable()->reorderable(false)->toArray(createNadotaRequest());

    expect($array['sortable'])->toBeTrue()
        ->and($array['props']['reorderable'])->toBeFalse();
});

it('can set item placeholder', function () {
    $field = ArrayField::make('Tags', 'tags')
        ->itemPlaceholder('Enter tag...');

    $request = createNadotaRequest();
    $array = $field->toArray($request, null, null);

    expect($array['props']['itemPlaceholder'])->toBe('Enter tag...');
});

it('can set default values', function () {
    $field = ArrayField::make('Numbers', 'numbers')
        ->defaultValues([1, 2, 3]);

    $request = createNadotaRequest();
    $array = $field->toArray($request, null, null);

    expect($array['props']['defaultValues'])->toBe([1, 2, 3]);
});

it('can set item rules', function () {
    $field = ArrayField::make('Scores', 'scores')
        ->itemRules(['min:0', 'max:100']);

    $request = createNadotaRequest();
    $array = $field->toArray($request, null, null);

    expect($array['props']['itemRules'])
        ->toContain('min:0')
        ->toContain('max:100');
});

it('can set options', function () {
    $field = ArrayField::make('Categories', 'categories')
        ->options(['tech', 'sports', 'music']);

    $request = createNadotaRequest();
    $array = $field->toArray($request, null, null);

    expect($array['props']['options'])->toBe(['tech', 'sports', 'music']);
});

it('can display as chips', function () {
    $field = ArrayField::make('Tags', 'tags')
        ->displayAsChips();

    $request = createNadotaRequest();
    $array = $field->toArray($request, null, null);

    expect($array['props']['displayAsChips'])->toBeTrue();
});

it('can set add button text', function () {
    $field = ArrayField::make('Items', 'items')
        ->addButtonText('Add New Item');

    $request = createNadotaRequest();
    $array = $field->toArray($request, null, null);

    expect($array['props']['addButtonText'])->toBe('Add New Item');
});

// 'numbers' is not fillable on TestModel (and not cast), so set it with forceFill()
// to get the raw value onto the model without mass-assignment silently dropping it.
it('resolves array value from model', function () {
    $model = createTestModel()->forceFill(['numbers' => [1, 3, 5, 4]]);
    $field = ArrayField::make('Numbers', 'numbers');
    $request = createNadotaRequest();

    $value = $field->resolve($request, $model, null);

    expect($value)->toBe([1, 3, 5, 4]);
});

it('resolves JSON string value from model', function () {
    $model = createTestModel()->forceFill(['numbers' => '[1,3,5,4]']);
    $field = ArrayField::make('Numbers', 'numbers');
    $request = createNadotaRequest();

    $value = $field->resolve($request, $model, null);

    expect($value)->toBe([1, 3, 5, 4]);
});

it('handles null value as empty array', function () {
    $model = createTestModel()->forceFill(['numbers' => null]);
    $field = ArrayField::make('Numbers', 'numbers');
    $request = createNadotaRequest();

    $value = $field->resolve($request, $model, null);

    expect($value)->toBe([]);
});

it('applies default values when empty', function () {
    $model = createTestModel()->forceFill(['numbers' => null]);
    $field = ArrayField::make('Numbers', 'numbers')
        ->defaultValues([1, 2, 3]);
    $request = createNadotaRequest();

    $value = $field->resolve($request, $model, null);

    expect($value)->toBe([1, 2, 3]);
});

it('casts values to integer type', function () {
    $model = createTestModel()->forceFill(['numbers' => ['1', '3', '5', '4']]);
    $field = ArrayField::make('Numbers', 'numbers')->integers();
    $request = createNadotaRequest();

    $value = $field->resolve($request, $model, null);

    expect($value)->toBe([1, 3, 5, 4])
        ->and($value[0])->toBeInt()
        ->and($value[1])->toBeInt();
});

it('casts values to string type', function () {
    $model = createTestModel(['tags' => [1, 2, 3]]);
    $field = ArrayField::make('Tags', 'tags')->strings();
    $request = createNadotaRequest();

    $value = $field->resolve($request, $model, null);

    expect($value)->toBe(['1', '2', '3'])
        ->and($value[0])->toBeString();
});

it('removes duplicates when unique is set', function () {
    $model = createTestModel()->forceFill(['numbers' => [1, 2, 2, 3, 3, 3]]);
    $field = ArrayField::make('Numbers', 'numbers')->unique();
    $request = createNadotaRequest();

    $value = $field->resolve($request, $model, null);

    expect($value)->toBe([1, 2, 3]);
});

it('adds array validation rule', function () {
    $field = ArrayField::make('Numbers', 'numbers');

    $rules = $field->getRules();

    expect($rules)->toContain('array');
});

it('adds min and max validation rules', function () {
    $field = ArrayField::make('Numbers', 'numbers')
        ->min(2)
        ->max(5);

    $rules = $field->getRules();

    expect($rules)
        ->toContain('array')
        ->toContain('min:2')
        ->toContain('max:5');
});

it('adds distinct validation when unique is set', function () {
    $field = ArrayField::make('Numbers', 'numbers')->unique();

    $rules = $field->getRules();

    expect($rules)->toContain('distinct');
});

it('fills model with array data', function () {
    $model = createTestModel();
    $request = createNadotaRequest(['numbers' => [1, 3, 5, 4]]);

    $field = ArrayField::make('Numbers', 'numbers');
    $field->fill($request, $model);

    expect($model->numbers)->toBe([1, 3, 5, 4]);
});

it('fills model and removes duplicates when unique is set', function () {
    $model = createTestModel();
    $request = createNadotaRequest(['numbers' => [1, 2, 2, 3]]);

    $field = ArrayField::make('Numbers', 'numbers')->unique();
    $field->fill($request, $model);

    expect($model->numbers)->toBe([1, 2, 3]);
});

it('fills model and casts values to type', function () {
    $model = createTestModel();
    $request = createNadotaRequest(['numbers' => ['1', '3', '5']]);

    $field = ArrayField::make('Numbers', 'numbers')->integers();
    $field->fill($request, $model);

    expect($model->numbers)->toBe([1, 3, 5])
        ->and($model->numbers[0])->toBeInt();
});

it('filters out empty values when filling', function () {
    $model = createTestModel();
    $request = createNadotaRequest(['tags' => ['tag1', '', 'tag2', null, 'tag3']]);

    $field = ArrayField::make('Tags', 'tags');
    $field->fill($request, $model);

    expect($model->tags)->toBe(['tag1', 'tag2', 'tag3']);
});

it('is hidden from index by default', function () {
    $field = ArrayField::make('Numbers', 'numbers');
    $request = createNadotaRequest();

    $array = $field->toArray($request, null, null);

    expect($array['showOnIndex'])->toBeFalse();
});

it('serializes to array correctly', function () {
    $model = createTestModel()->forceFill(['numbers' => [1, 3, 5, 4]]);
    $field = ArrayField::make('Numbers', 'numbers')
        ->integers()
        ->unique()
        ->min(1)
        ->max(10)
        ->reorderable()
        ->itemPlaceholder('Enter number...')
        ->displayAsChips();

    $request = createNadotaRequest();
    $array = $field->toArray($request, $model, null);

    expect($array)
        ->toHaveKey('label', 'Numbers')
        ->toHaveKey('attribute', 'numbers')
        ->toHaveKey('value', [1, 3, 5, 4])
        ->toHaveKey('props')
        ->and($array['props']['valueType'])->toBe('integer')
        ->and($array['props']['allowDuplicates'])->toBeFalse()
        ->and($array['props']['minItems'])->toBe(1)
        ->and($array['props']['maxItems'])->toBe(10)
        ->and($array['props']['sortable'])->toBeTrue()
        ->and($array['props']['displayAsChips'])->toBeTrue()
        ->and($array['props']['itemPlaceholder'])->toBe('Enter number...');
});

it('is an array field rendered by the FieldArray component', function () {
    $field = ArrayField::make('Tags', 'tags');

    expect($field->getType())->toBe('array')
        ->and($field->getComponent())->toBe('FieldArray');
});

it('has sensible defaults in props', function () {
    expect(ArrayField::make('Tags', 'tags')->toArray(createNadotaRequest())['props'])->toBe([
        'valueType' => null,
        'allowDuplicates' => true,
        'minItems' => null,
        'maxItems' => null,
        'reorderable' => true,
        'sortable' => true,
        'itemPlaceholder' => 'Enter value...',
        'defaultValues' => [],
        'itemRules' => [],
        'options' => null,
        'displayAsChips' => false,
        'addButtonText' => 'Add Item',
    ]);
});

it('puts the type rule first in the item rules', function () {
    expect(ArrayField::make('Scores', 'scores')->integers()->itemRules(['min:0'])->getItemRules())->toBe(['integer', 'min:0'])
        ->and(ArrayField::make('Scores', 'scores')->numbers()->getItemRules())->toBe(['numeric'])
        ->and(ArrayField::make('Flags', 'flags')->valueType('boolean')->getItemRules())->toBe(['boolean'])
        ->and(ArrayField::make('Emails', 'emails')->emails()->getItemRules())->toBe(['email'])
        ->and(ArrayField::make('X', 'x')->valueType('custom')->getItemRules())->toBe([]);
});

it('casts booleans and floats', function () {
    $model = createTestModel()->forceFill(['numbers' => ['1.5', '2']]);
    $flags = createTestModel()->forceFill(['numbers' => [1, 0, '']]);

    expect(ArrayField::make('N', 'numbers')->numbers()->resolve(createNadotaRequest(), $model, null))->toBe([1.5, 2.0])
        ->and(ArrayField::make('F', 'numbers')->valueType('boolean')->resolve(createNadotaRequest(), $flags, null))->toBe([true, false, false]);
});

it('wraps a scalar stored value in an array', function () {
    $model = createTestModel()->forceFill(['numbers' => 5]);

    expect(ArrayField::make('N', 'numbers')->resolve(createNadotaRequest(), $model, null))->toBe([5]);
});

it('does not fill a readonly, disabled or computed field', function (callable $configure) {
    $model = createTestModel(['tags' => ['keep']]);

    $configure(ArrayField::make('Tags', 'tags'))->fill(createNadotaRequest(['tags' => ['new']]), $model);

    expect($model->tags)->toBe(['keep']);
})->with([
    'readonly' => [fn ($f) => $f->readonly()],
    'disabled' => [fn ($f) => $f->disabled()],
    'computed' => [fn ($f) => $f->computed()],
]);

it('validates the size of the array', function () {
    $rules = arrayFieldRules(ArrayField::make('Tags', 'tags')->min(1)->max(2));

    expect(Validator::make(['tags' => []], $rules)->fails())->toBeTrue()
        ->and(Validator::make(['tags' => ['a', 'b', 'c']], $rules)->fails())->toBeTrue()
        ->and(Validator::make(['tags' => 'a'], $rules)->fails())->toBeTrue()
        ->and(Validator::make(['tags' => ['a']], $rules)->passes())->toBeTrue();
});

it('validates every item against the item rules', function () {
    $rules = arrayFieldRules(ArrayField::make('Emails', 'emails')->emails());

    expect(Validator::make(['emails' => ['ok@school.test', 'not-an-email']], $rules)->fails())->toBeTrue();
})->skip('ISSUE FLD-005: getItemRules() is only sent to the frontend, no {attribute}.* rules are built for the backend');

it('rejects duplicated items when unique', function () {
    $rules = arrayFieldRules(ArrayField::make('Tags', 'tags')->unique());

    expect(Validator::make(['tags' => ['a', 'a']], $rules)->fails())->toBeTrue();
})->skip('ISSUE FLD-005: unique() adds "distinct" to the array attribute itself, where Laravel ignores it (it needs tags.*)');

it('accepts closure rules next to the array rule', function () {
    $field = ArrayField::make('Tags', 'tags')->rules([fn ($attribute, $value, $fail) => null]);

    expect($field->getRules())->toHaveCount(2);
})->skip('ISSUE FLD-009: ArrayField::getRules() runs array_unique() over the rules, a Closure throws "could not be converted to string"');

it('is not sortable on the index unless asked', function () {
    expect(ArrayField::make('Tags', 'tags')->isSortable())->toBeFalse()
        ->and(ArrayField::make('Tags', 'tags')->toArray(createNadotaRequest())['sortable'])->toBeFalse();
});

