<?php

namespace SchoolAid\Nadota\Http\Fields\Traits;

use Illuminate\Validation\ValidationException;
use League\Flysystem\FilesystemException;
use RuntimeException;

/**
 * A disk that does not store a file answers `false` instead of throwing (unless its config has
 * `'throw' => true`). Without looking at the answer, the record keeps the path of a file that does
 * not exist and the file it replaced is deleted once the save commits.
 */
trait StoresUploads
{
    /**
     * Run a write and return its answer. When the disk refuses it, the failure is reported and the
     * save stops with a 422 on this field: the persist service rolls back, so the record and the
     * file it had stay as they were.
     *
     * @param \Closure(): mixed $write
     *
     * @throws ValidationException
     */
    protected function storeOrFail(\Closure $write): mixed
    {
        try {
            $stored = $write();
        } catch (FilesystemException $e) {
            $stored = false;
        }

        if ($stored !== false) {
            return $stored;
        }

        report($e ?? new RuntimeException("The disk did not store the upload of '{$this->getAttribute()}' (" . static::class . ').'));

        throw ValidationException::withMessages([
            $this->getAttribute() => [__('nadota::files.not_stored')],
        ]);
    }
}
