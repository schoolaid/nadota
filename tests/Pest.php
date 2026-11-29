<?php

/*
|--------------------------------------------------------------------------
| Test Case
|--------------------------------------------------------------------------
|
| The closure you provide to your test functions is always bound to a specific PHPUnit test
| case class. By default, that class is "PHPUnit\Framework\TestCase". Of course, you may
| need to change it using the "uses()" function to bind a different classes or traits.
|
*/

pest()->extend(\SchoolAid\Nadota\Tests\TestCase::class)
    ->use(\Illuminate\Foundation\Testing\RefreshDatabase::class)
    ->in('Feature', 'Unit', 'ServiceIntegration');

pest()->extend(\SchoolAid\Nadota\Tests\Mcp\McpTestCase::class)
    ->use(\Illuminate\Foundation\Testing\RefreshDatabase::class)
    ->in('Mcp');

/*
|--------------------------------------------------------------------------
| Expectations
|--------------------------------------------------------------------------
|
| When you're writing tests, you often need to check that values meet certain conditions. The
| "expect()" function gives you access to a set of "expectations" methods that you can use
| to assert different things. Of course, you may extend the Expectation API at any time.
|
*/

expect()->extend('toBeField', function () {
    return $this->toBeInstanceOf(\SchoolAid\Nadota\Http\Fields\Field::class);
});

expect()->extend('toHaveFieldAttribute', function (string $attribute) {
    return $this->and($this->value->getAttribute())->toBe($attribute);
});

expect()->extend('toBeFieldType', function (string $type) {
    return $this->and($this->value->getType())->toBe($type);
});

/*
|--------------------------------------------------------------------------
| Functions
|--------------------------------------------------------------------------
|
| While Pest is very powerful out-of-the-box, you may have some testing code specific to your
| project that you don't want to repeat in every file. Here you can also expose helpers as
| global functions to help you to reduce the number of lines of code in your test files.
|
*/

function createTestModel(array $attributes = []): \SchoolAid\Nadota\Tests\Models\TestModel
{
    return new \SchoolAid\Nadota\Tests\Models\TestModel($attributes);
}

function createTestResource(): \SchoolAid\Nadota\Tests\Resources\TestResource
{
    return new \SchoolAid\Nadota\Tests\Resources\TestResource();
}

function createNadotaRequest(array $data = []): \SchoolAid\Nadota\Http\Requests\NadotaRequest
{
    $request = new \SchoolAid\Nadota\Http\Requests\NadotaRequest();
    $request->merge($data);
    return $request;
}
/**
 * Calls an MCP read tool on the fixture server as $user.
 *
 * @param  array<string, mixed>  $arguments
 */
function mcpTool(\SchoolAid\Nadota\Tests\Mcp\Fixtures\McpUser $user, string $tool, array $arguments = []): \Laravel\Mcp\Server\Testing\TestResponse
{
    return \SchoolAid\Nadota\Tests\Mcp\Fixtures\McpTestServer::actingAs($user)->tool($tool, $arguments);
}

/**
 * Read a protected property of an object under test (fields keep their configuration in
 * protected properties and only expose `fieldData` through __get()).
 */
function protectedProperty(object $object, string $name): mixed
{
    return (new ReflectionProperty($object, $name))->getValue($object);
}
