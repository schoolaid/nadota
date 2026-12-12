<?php

namespace SchoolAid\Nadota\Tests\Fixtures\Resources;

use SchoolAid\Nadota\Http\Fields\ArrayField;
use SchoolAid\Nadota\Http\Fields\Input;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;
use SchoolAid\Nadota\Resource;
use SchoolAid\Nadota\Tests\Fixtures\Models\Student;

/**
 * An item rule that excludes some items and not others: an item equal to "drop" is excluded
 * (`exclude_if:skills.*,drop`), the rest must fit in 4 characters.
 *
 * Route key: "drop-item-student".
 */
class DropItemStudentResource extends Resource
{
    public string $model = Student::class;

    public function fields(NadotaRequest $request): array
    {
        return [
            Input::make('Name', 'name')->required(),
            Input::make('Email', 'email'),
            ArrayField::make('Skills', 'skills')->nullable()
                ->itemRules(['exclude_if:skills.*,drop', 'max:4']),
        ];
    }
}
