<?php

/*
 * Textos del export de un recurso (ResourceExportService): el `message` del 403/422 que el panel
 * muestra cuando falla, y las celdas de sí o no. Una aplicación los cambia en lang/vendor/nadota/{locale}/export.php
 * (php artisan vendor:publish --tag=nadota-lang copia estos archivos ahí).
 */

return [
    'not_enabled' => 'La exportación no está habilitada para este recurso.',
    'format_not_allowed' => "El formato de exportación ':format' no está permitido. Formatos permitidos: :allowed",
    'no_exporter' => "No hay un exportador disponible para el formato ':format'.",
    'no_exportable_columns' => 'Ninguna de las columnas pedidas se puede exportar.',
    'too_many_records' => 'Demasiados registros para exportar (:count); el límite es :limit. Acota la búsqueda o los filtros.',
    // Celdas de los campos de sí o no
    'yes' => 'Sí',
    'no' => 'No',
];
