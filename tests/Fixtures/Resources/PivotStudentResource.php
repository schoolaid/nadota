<?php

namespace SchoolAid\Nadota\Tests\Fixtures\Resources;

use SchoolAid\Nadota\Http\Fields\Input;
use SchoolAid\Nadota\Http\Fields\Number;
use SchoolAid\Nadota\Http\Fields\Relations\BelongsToMany;
use SchoolAid\Nadota\Http\Fields\Relations\MorphToMany;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;
use SchoolAid\Nadota\Resource;
use SchoolAid\Nadota\Tests\Fixtures\Models\Student;

/**
 * Route key: "pivot-student". Students whose courses declare a pivot field with rules
 * (score: required integer 0–10, custom message) and whose labels only accept the labels
 * attachableQuery() leaves (name not "Hidden"). For the attachment pivot validation tests
 * (attachments roadmap Phase 5, TRT-023).
 */
class PivotStudentResource extends Resource
{
    public string $model = Student::class;

    public function fields(NadotaRequest $request): array
    {
        return [
            Input::make('Name', 'name'),
            BelongsToMany::make('Courses', 'courses', CourseResource::class)
                ->pivotFields([
                    Number::make('Score', 'score')
                        ->rules(['required', 'integer', 'between:0,10'])
                        ->validationMessages(['between' => 'The score goes from 0 to 10.']),
                ]),
            MorphToMany::make('Labels', 'labels', LabelResource::class)
                ->attachableQuery(fn ($query) => $query->where('name', '!=', 'Hidden')),
        ];
    }
}
