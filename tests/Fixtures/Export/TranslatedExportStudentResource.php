<?php

namespace SchoolAid\Nadota\Tests\Fixtures\Export;

use SchoolAid\Nadota\Http\Fields\Checkbox;
use SchoolAid\Nadota\Http\Fields\Input;
use SchoolAid\Nadota\Http\Fields\Select;
use SchoolAid\Nadota\Http\Fields\Status;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;
use SchoolAid\Nadota\Resource;
use SchoolAid\Nadota\Tests\Fixtures\Models\Student;

/**
 * Route key: "translated-export-student". Its labels are translation keys, as an application writes them.
 */
class TranslatedExportStudentResource extends Resource
{
    public const LABELS = ['draft' => 'student.status.draft', 'enrolled' => 'student.status.enrolled', 'gone' => 'student.status.gone'];

    public string $model = Student::class;

    public function fields(NadotaRequest $request): array
    {
        return [
            Input::make('student.name', 'name'),
            Select::make('Select', 'status')->options(self::LABELS),
            Status::make('Status', 'status')->withKey('badge')->map(array_map(fn ($label) => ['label' => $label, 'color' => 'green'], self::LABELS)),
            Select::make('Keys', 'status')->withKey('keys')->options(self::LABELS)->withoutTranslation(),
            Checkbox::make('Active', 'is_active'),
            Input::make('Age', 'age'),
        ];
    }
}
