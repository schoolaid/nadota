<?php

/*
 * Textos genéricos de las acciones de un recurso (ActionController): el `message` del 500 que el panel
 * muestra cuando una acción falla y app.debug está apagado. Una aplicación los cambia en
 * lang/vendor/nadota/{locale}/actions.php (php artisan vendor:publish --tag=nadota-lang copia estos
 * archivos ahí).
 */

return [
    'failed' => 'No se pudo completar la acción.',
];
