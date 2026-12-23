<?php

/*
 * Refusal of a file the disk did not store (File, Image, MultiImage, Signature): the 422 on the
 * field. An application changes it in lang/vendor/nadota/{locale}/files.php
 * (php artisan vendor:publish --tag=nadota-lang copies these files there).
 */

return [
    'not_stored' => 'The file could not be saved. Try again.',
];
