<?php

/*
 * Refusal of a file the disk did not store (File, Image, MultiImage, Signature): the 422 on the
 * field. `not_readable`: a signature that is not an image. An application changes it in lang/vendor/nadota/{locale}/files.php
 * (php artisan vendor:publish --tag=nadota-lang copies these files there).
 */

return [
    'not_stored' => 'The file could not be saved. Try again.',
    'not_readable' => 'The signature could not be read. Try again.',
];
