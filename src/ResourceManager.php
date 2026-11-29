<?php

namespace SchoolAid\Nadota;

use Exception;
use Illuminate\Support\Collection;
use ReflectionClass;
use SchoolAid\Nadota\Http\Helpers\Helpers;
use Symfony\Component\Finder\Finder;

class ResourceManager
{
    protected static ?Collection $resources = null;

    /**
     * Register every Resource subclass declared in a *Resource.php file under $path.
     *
     * $path is relative to base_path() unless it is absolute; a directory that does not exist
     * registers nothing. The class is read from the file's namespace and class declaration, so any
     * PSR-4 mapping works. Discovered resources are added to the ones already registered.
     *
     * @throws Exception
     */
    public static function registerResource($path): static
    {
        $path = static::isAbsolutePath($path) ? $path : base_path($path);

        if (!is_dir($path)) {
            return new static();
        }

        $resources = [];

        $finder = new Finder();
        $finder->in($path)->files()->name('*Resource.php');

        foreach ($finder as $file) {
            $resourceClass = static::classDeclaredIn($file->getPathname());

            if ($resourceClass !== null
                && is_subclass_of($resourceClass, Resource::class)
                && (new ReflectionClass($resourceClass))->isInstantiable()) {
                $key = Helpers::toUri($resourceClass);
                $registered = static::getResources()->get($key)['class'] ?? $resourceClass;
                if (isset($resources[$key]) || $registered !== $resourceClass) {
                    throw new Exception("Resource with uri key $key already exists");
                }

                $resource = new $resourceClass();
                if (!isset($resource->model)) {
                    throw new Exception("Resource $resourceClass must have a model property");
                }

                $resources[$key] = [
                    'class' => $resourceClass,
                    'model' => $resource->model,
                ];
            }
        }

        static::$resources = static::getResources()->merge($resources);
        return new static();
    }

    protected static function isAbsolutePath(string $path): bool
    {
        return str_starts_with($path, '/') || str_starts_with($path, '\\') || preg_match('#^[A-Za-z]:[\\\\/]#', $path) === 1;
    }

    /**
     * The fully qualified name of the class declared in a PHP file, or null when it declares none.
     */
    protected static function classDeclaredIn(string $file): ?string
    {
        $tokens = token_get_all(file_get_contents($file));
        $namespace = '';
        $count = count($tokens);

        for ($i = 0; $i < $count; $i++) {
            if (!is_array($tokens[$i])) {
                continue;
            }

            if ($tokens[$i][0] === T_NAMESPACE) {
                $namespace = '';
                for ($j = $i + 1; $j < $count && $tokens[$j] !== ';' && $tokens[$j] !== '{'; $j++) {
                    if (is_array($tokens[$j]) && in_array($tokens[$j][0], [T_NAME_QUALIFIED, T_STRING], true)) {
                        $namespace .= $tokens[$j][1];
                    }
                }
                $i = $j;
                continue;
            }

            if ($tokens[$i][0] === T_CLASS) {
                // Skip `Foo::class` and anonymous classes (`new class`)
                $previous = static::previousSignificantToken($tokens, $i);
                if ($previous !== null && (($previous === T_DOUBLE_COLON) || $previous === T_NEW)) {
                    continue;
                }

                for ($j = $i + 1; $j < $count; $j++) {
                    if (is_array($tokens[$j]) && $tokens[$j][0] === T_STRING) {
                        return ltrim($namespace . '\\' . $tokens[$j][1], '\\');
                    }
                    if (is_array($tokens[$j]) && $tokens[$j][0] === T_WHITESPACE) {
                        continue;
                    }
                    break;
                }
            }
        }

        return null;
    }

    private static function previousSignificantToken(array $tokens, int $index): int|string|null
    {
        for ($i = $index - 1; $i >= 0; $i--) {
            if (is_array($tokens[$i]) && in_array($tokens[$i][0], [T_WHITESPACE, T_COMMENT, T_DOC_COMMENT], true)) {
                continue;
            }

            return is_array($tokens[$i]) ? $tokens[$i][0] : $tokens[$i];
        }

        return null;
    }

    public static function getResourceByKey($key): string
    {
        $resources = static::getResources();

        return tap(once(function () use ($resources, $key) {
            return $resources[$key]['class'] ?? null;
        }), function ($resource) {
            abort_if(is_null($resource), 404);
        });
    }

    public static function getResources(): Collection
    {
        return static::$resources ?? collect();
    }

    public static function exists($key): bool
    {
        $resources = static::getResources();

        return isset($resources[$key]);
    }

    /**
     * Remove resources by their class names.
     *
     * @param array<class-string> $resourceClasses
     */
    public static function removeResourcesByClass(array $resourceClasses): void
    {
        if (static::$resources === null) {
            return;
        }

        static::$resources = static::$resources->reject(function ($resource) use ($resourceClasses) {
            return in_array($resource['class'], $resourceClasses);
        });
    }

    /**
     * Register a single resource class directly
     * Used for built-in package resources
     *
     * @param string $resourceClass
     * @throws Exception
     */
    public static function registerResourceClass(string $resourceClass): void
    {
        if (!is_subclass_of($resourceClass, Resource::class)) {
            throw new Exception("Class $resourceClass must extend Resource");
        }

        if (static::$resources === null) {
            static::$resources = collect();
        }

        $key = Helpers::toUri($resourceClass);

        if (static::$resources->has($key)) {
            return;
        }

        $resource = new $resourceClass();

        if (!isset($resource->model)) {
            throw new Exception("Resource $resourceClass must have a model property");
        }

        static::$resources[$key] = [
            'class' => $resourceClass,
            'model' => $resource->model,
        ];
    }
}