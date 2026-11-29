<?php

/*
 * Codebase-wide guards that no single class test covers.
 */

/**
 * Parameters typed without `?`/`null` whose default is null ("implicitly nullable"), as
 * "path:line $name" strings. Deprecated in PHP 8.4, reported only when the file is compiled,
 * and not visible through Reflection, so the source is read token by token.
 *
 * @return array<int, string>
 */
function srcImplicitlyNullableParameters(string $file): array
{
    $tokens = array_values(array_filter(
        token_get_all(file_get_contents($file)),
        fn ($token) => ! is_array($token) || ! in_array($token[0], [T_WHITESPACE, T_COMMENT, T_DOC_COMMENT], true),
    ));
    $text = fn ($token) => is_array($token) ? $token[1] : $token;
    $found = [];

    foreach ($tokens as $index => $token) {
        if (! is_array($token) || ! in_array($token[0], [T_FUNCTION, T_FN], true)) {
            continue;
        }

        // Find the opening parenthesis of the parameter list.
        $i = $index + 1;
        while (isset($tokens[$i]) && $tokens[$i] !== '(') {
            $i++;
        }

        $depth = 0;
        $parameter = [];
        for (; isset($tokens[$i]); $i++) {
            $current = $tokens[$i];
            if ($current === '(' || $current === '[') {
                $depth++;
                if ($depth === 1) {
                    continue;
                }
            } elseif ($current === ')' || $current === ']') {
                $depth--;
            }

            if ($depth === 0 || ($depth === 1 && $current === ',')) {
                $found = array_merge($found, srcCheckParameter($parameter, $text, $file));
                $parameter = [];
                if ($depth === 0) {
                    break;
                }

                continue;
            }

            $parameter[] = $current;
        }
    }

    return $found;
}

/** @return array<int, string> */
function srcCheckParameter(array $parameter, callable $text, string $file): array
{
    $variableAt = null;
    foreach ($parameter as $position => $token) {
        if (is_array($token) && $token[0] === T_VARIABLE) {
            $variableAt = $position;
            break;
        }
    }

    if ($variableAt === null) {
        return [];
    }

    $modifiers = ['public', 'protected', 'private', 'readonly', '&', '...'];
    $type = array_values(array_filter(
        array_map($text, array_slice($parameter, 0, $variableAt)),
        fn ($part) => ! in_array(strtolower($part), $modifiers, true),
    ));
    $default = array_map($text, array_slice($parameter, $variableAt + 1));

    $typeText = strtolower(implode('', $type));
    $defaultsToNull = count($default) === 2 && $default[0] === '=' && strtolower($default[1]) === 'null';

    if ($typeText === '' || ! $defaultsToNull || str_starts_with($typeText, '?')
        || preg_match('/(^|[|(])(null|mixed)($|[|)])/', $typeText)) {
        return [];
    }

    $token = $parameter[$variableAt];

    return [str_replace(dirname(__DIR__, 2) . '/', '', $file) . ':' . $token[2] . ' ' . $token[1]];
}

it('declares no implicitly nullable parameter in src/ (deprecated in PHP 8.4)', function () {
    $found = [];
    $files = new RecursiveIteratorIterator(new RecursiveDirectoryIterator(dirname(__DIR__, 2) . '/src', FilesystemIterator::SKIP_DOTS));

    foreach ($files as $file) {
        if ($file->getExtension() === 'php') {
            $found = array_merge($found, srcImplicitlyNullableParameters($file->getPathname()));
        }
    }

    expect($found)->toBe([]);
});

it('detects an implicitly nullable parameter', function () {
    $file = tempnam(sys_get_temp_dir(), 'nadota-src');
    file_put_contents($file, "<?php\nfunction a(string \$x = null, ?int \$y = null, int|null \$z = null, mixed \$m = null, \$u = null) {}\n");

    try {
        expect(srcImplicitlyNullableParameters($file))->toHaveCount(1)
            ->and(srcImplicitlyNullableParameters($file)[0])->toEndWith(':2 $x');
    } finally {
        unlink($file);
    }
});
