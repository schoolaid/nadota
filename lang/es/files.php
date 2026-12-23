<?php

/*
 * Rechazo de un archivo que el disco no guardó (File, Image, MultiImage, Signature): el 422 en el
 * campo. Una aplicación lo cambia en lang/vendor/nadota/{locale}/files.php
 * (php artisan vendor:publish --tag=nadota-lang copia estos archivos ahí).
 */

return [
    'not_stored' => 'No se pudo guardar el archivo. Intenta otra vez.',
];
