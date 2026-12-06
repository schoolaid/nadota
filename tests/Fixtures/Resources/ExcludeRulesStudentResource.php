<?php

namespace SchoolAid\Nadota\Tests\Fixtures\Resources;

use SchoolAid\Nadota\Http\Fields\ArrayField;
use SchoolAid\Nadota\Http\Fields\Input;
use SchoolAid\Nadota\Http\Fields\KeyValue;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;
use SchoolAid\Nadota\Resource;
use SchoolAid\Nadota\Tests\Fixtures\Models\Student;

/**
 * Fields with `exclude_unless:email,edit@x.com` rules: on the attribute (bio), on a KeyValue key
 * (settings.discount) and on ArrayField items (skills.*). Only an `edit@x.com` email lets them in.
 *
 * Route key: "exclude-rules-student".
 */
class ExcludeRulesStudentResource extends Resource
{
    public string $model = Student::class;

    public function fields(NadotaRequest $request): array
    {
        return [
            Input::make('Name', 'name')->required(),
            Input::make('Email', 'email'),
            Input::make('Bio', 'bio')->rules(['exclude_unless:email,edit@x.com', 'max:3']),
            KeyValue::make('Settings', 'settings')->nullable()
                ->keyRules('discount', ['exclude_unless:email,edit@x.com', 'integer', 'max:10']),
            ArrayField::make('Skills', 'skills')->nullable()
                ->itemRules(['exclude_unless:email,edit@x.com', 'max:3']),
        ];
    }
}
