<?php

namespace SchoolAid\Nadota\Http\Helpers;

use Illuminate\Support\Str;

class Helpers
{
    public static function toUri(string $class): string
    {
        $uri = Str::plural(Str::kebab(class_basename($class)));
        return str_replace('-resources', '', $uri);
    }
    public static function slug(string $text): string
    {
        return Str::slug($text);
    }

    /**
     * A sort direction Builder::orderBy() accepts: "asc" or "desc" (any case),
     * $default for anything else (missing, empty, not a string, unknown).
     */
    public static function sortDirection(mixed $direction, string $default = 'desc'): string
    {
        $direction = is_string($direction) ? strtolower(trim($direction)) : null;

        return in_array($direction, ['asc', 'desc'], true) ? $direction : $default;
    }

    /**
     * A page size or limit from the request: $default when it is missing, empty, not an
     * integer or below one; capped at $max.
     */
    public static function pageSize(mixed $value, int $default, int $max): int
    {
        $size = is_int($value) ? $value : filter_var(is_string($value) ? trim($value) : $value, FILTER_VALIDATE_INT);

        if (!is_int($size) || $size < 1) {
            return min($default, $max);
        }

        return min($size, $max);
    }

    public static function make(...$arguments): static
    {
        return new static(...$arguments);
    }
}
