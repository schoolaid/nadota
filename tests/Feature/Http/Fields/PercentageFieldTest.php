<?php

use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use SchoolAid\Nadota\Tests\Concerns\InteractsWithNadotaApi;
use SchoolAid\Nadota\Tests\Fixtures\Models\Student;

/*
 * Percentage over HTTP (StudentResource's `discount_percent`, a decimal(5,2) column cast as
 * `decimal:2`), as the contract of the shared frontend expects it
 * (marketaid/contrato-nadota-unificar.md): the number is stored as sent (0–100), read back as a
 * number, rejected outside min/max with a standard 422, filtered as a Number range, sortable and
 * exported as "12.50%".
 */

uses(InteractsWithNadotaApi::class);

beforeEach(fn () => $this->bootNadotaApi());

function percentageFieldOf(TestResponse $response): ?array
{
    return collect($response->json('data.attributes'))->firstWhere('key', 'discount_percent');
}

it('stores the number sent, as a number or a numeric string, without dividing it by 100', function (mixed $input) {
    $student = Student::create(['name' => 'Ana']);

    $this->putJson($this->apiUrl('student', (string) $student->id), ['name' => 'Ana', 'discount_percent' => $input])
        ->assertOk();

    expect(DB::table('fx_students')->where('id', $student->id)->value('discount_percent'))->toEqual(12.5);

    $field = percentageFieldOf($this->getJson($this->apiUrl('student', (string) $student->id))->assertOk());

    expect($field['value'])->toBe(12.5);
})->with([
    'number' => [12.5],
    'numeric string' => ['12.5'],
]);

it('sends the field with its props, rules and a numeric value on the detail view', function () {
    $student = Student::create(['name' => 'Ana', 'discount_percent' => '12.50']);

    expect($student->fresh()->discount_percent)->toBe('12.50');

    $field = percentageFieldOf($this->getJson($this->apiUrl('student', (string) $student->id))->assertOk());

    expect($field)->toMatchArray([
        'key' => 'discount_percent',
        'label' => 'Discount',
        'attribute' => 'discount_percent',
        'type' => 'percentage',
        'component' => 'FieldPercentage',
        'props' => ['min' => 0, 'max' => 100, 'step' => 0.01, 'decimals' => 2],
        'rules' => ['nullable', 'numeric', 'min:0', 'max:100'],
        'value' => 12.5,
    ]);
});

it('answers a standard 422 above max', function () {
    $student = Student::create(['name' => 'Ana', 'discount_percent' => 10]);

    $this->putJson($this->apiUrl('student', (string) $student->id), ['name' => 'Ana', 'discount_percent' => 150])
        ->assertUnprocessable()
        ->assertOnlyJsonValidationErrors('discount_percent')
        // Nadota's 422 says "Validation failed" in `message`; the frontend reads errors.<key>[0]
        ->assertJsonPath('errors', ['discount_percent' => ['The discount percent field must not be greater than 100.']]);

    expect(DB::table('fx_students')->where('id', $student->id)->value('discount_percent'))->toEqual(10);
});

it('clears the value with null or an empty string', function (mixed $input) {
    $student = Student::create(['name' => 'Ana', 'discount_percent' => 10]);

    $this->putJson($this->apiUrl('student', (string) $student->id), ['name' => 'Ana', 'discount_percent' => $input])
        ->assertOk();

    expect(DB::table('fx_students')->where('id', $student->id)->value('discount_percent'))->toBeNull();
})->with([
    'null' => [null],
    'empty string' => [''],
]);

it('filters the index by a range and sorts by the column', function () {
    Student::create(['name' => 'Low', 'discount_percent' => 5]);
    Student::create(['name' => 'Mid', 'discount_percent' => 12.5]);
    Student::create(['name' => 'High', 'discount_percent' => 80]);

    $names = fn (string $query) => collect($this->getJson($this->apiUrl('student') . $query)->assertOk()->json('data'))
        ->map(fn ($row) => collect($row['attributes'])->firstWhere('key', 'name')['value'])
        ->all();

    expect($names('?filters[discount_percent_from]=10&filters[discount_percent_to]=50'))->toBe(['Mid'])
        ->and($names('?sortField=discount_percent&sortDirection=desc'))->toBe(['High', 'Mid', 'Low']);
});

it('exports the value with two decimals and a percent sign', function () {
    Student::create(['name' => 'Ana', 'discount_percent' => 12.5]);

    $csv = $this->get($this->apiUrl('student', 'export?format=csv&columns[]=name&columns[]=discount_percent'))
        ->assertOk()
        ->streamedContent();

    $lines = array_filter(explode("\n", preg_replace('/^\xEF\xBB\xBF/', '', $csv)), fn ($line) => $line !== '');
    $rows = array_values(array_map(fn ($line) => str_getcsv($line, ',', '"', '\\'), $lines));

    expect($rows)->toBe([
        ['Name', 'Discount'],
        ['Ana', '12.50%'],
    ]);
});
