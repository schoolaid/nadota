<?php

/*
 * Texts of the resource export (ResourceExportService): the `message` of the 403/422 the panel
 * shows when it fails, and the yes/no cells. An application overrides them in lang/vendor/nadota/{locale}/export.php
 * (php artisan vendor:publish --tag=nadota-lang copies these files there).
 */

return [
    'not_enabled' => 'Export is not enabled for this resource.',
    'format_not_allowed' => "Export format ':format' is not allowed. Allowed formats: :allowed",
    'no_exporter' => "No exporter is available for the format ':format'.",
    'no_exportable_columns' => 'None of the requested columns can be exported.',
    'too_many_records' => 'Too many records to export (:count); the limit is :limit. Narrow the search or the filters.',
    // Cells of the yes/no fields
    'yes' => 'Yes',
    'no' => 'No',
];
