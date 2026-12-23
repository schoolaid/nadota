<?php

/*
 * Rechazo de un archivo que el disco no guardó (File, Image, MultiImage, Signature): el 422 en el
 * campo. `not_readable`: una firma que no es una imagen. Una aplicación lo cambia en lang/vendor/nadota/{locale}/files.php
 * (php artisan vendor:publish --tag=nadota-lang copia estos archivos ahí).
 */

return [
    'not_stored' => 'No se pudo guardar el archivo. Intenta otra vez.',
    'not_readable' => 'No se pudo leer la firma. Intenta otra vez.',
];
