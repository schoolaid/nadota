<?php

use Illuminate\Support\ServiceProvider;
use SchoolAid\Nadota\NadotaService;
use SchoolAid\Nadota\NadotaServiceProvider;
use SchoolAid\Nadota\ResourceManager;
use SchoolAid\Nadota\Resources\ActionEventResource;
use SchoolAid\Nadota\Tests\Fixtures\Menu\MenuState;

/*
 * Boots the real NadotaServiceProvider inside the Testbench app. TestCase does
 * not load it and pre-fills nadota.* keys, so each test first replaces the
 * whole nadota config with what an application would have.
 *
 * path_resources points at tests/Fixtures/Menu, so the scan registers the four
 * menu fixture resources.
 */

beforeEach(function () {
    MenuState::reset();
    MenuState::resetRegistry();
});

afterEach(function () {
    MenuState::reset();
    MenuState::resetRegistry();
});

/** Replace the nadota config with $config (an app that did not publish the file) and boot the package. */
function audBootNadota(array $config = []): void
{
    config()->set('nadota', array_merge(['path_resources' => 'tests/Fixtures/Menu'], $config));
    app()->register(NadotaServiceProvider::class, true);
    app('router')->getRoutes()->refreshNameLookups();
}

function audPackageMigrationsPath(): string
{
    return realpath(dirname(__DIR__, 3) . '/database/migrations');
}

it('merges the package defaults under the keys the application did not set', function () {
    audBootNadota(['export' => ['formats' => ['csv']]]);

    expect(config('nadota.path_resources'))->toBe('tests/Fixtures/Menu')
        ->and(config('nadota.export.formats'))->toBe(['csv'])   // the app's block wins as a whole (shallow merge)
        ->and(config('nadota.export.default_format'))->toBeNull()
        ->and(config('nadota.api.prefix'))->toBe('nadota-api')
        ->and(config('nadota.middlewares'))->toBe(['api', 'auth']);
});

it('mounts the API routes under nadota-api', function () {
    audBootNadota();

    expect(app('router')->getRoutes()->getByName('nadota.api.menu')->uri())->toBe('nadota-api/menu')
        ->and(app('router')->getRoutes()->getByName('nadota.api.global.options')->uri())->toBe('nadota-api/options');
});

it('applies the default api middleware to the protected routes when the config is not published', function () {
    audBootNadota();

    expect(app('router')->getRoutes()->getByName('nadota.api.menu')->middleware())->toContain('api');
});

it('loads the action events migrations and registers ActionEventResource while tracking is enabled', function () {
    audBootNadota();

    $paths = array_map('realpath', app('migrator')->paths());

    expect($paths)->toContain(audPackageMigrationsPath())
        ->and(ResourceManager::exists('action-event'))->toBeTrue();
});

it('skips the migrations and ActionEventResource when tracking is disabled', function () {
    audBootNadota(['action_events' => ['enabled' => false]]);

    $paths = array_map('realpath', app('migrator')->paths());

    expect($paths)->not->toContain(audPackageMigrationsPath())
        ->and(ResourceManager::exists('action-event'))->toBeFalse();
});

it('removes the resources excluded before the package boots', function () {
    NadotaService::excludeResources([ActionEventResource::class]);

    audBootNadota();

    expect(ResourceManager::exists('action-event'))->toBeFalse();
});

it('also applies exclusions registered after the package booted (an app provider boot())', function () {
    // AUD-036: package providers boot before the application's, so AppServiceProvider::boot() runs late.
    audBootNadota();

    NadotaService::excludeResources([ActionEventResource::class]);

    expect(ResourceManager::exists('action-event'))->toBeFalse();
});

it('publishes the config file under the nadota-config tag', function () {
    audBootNadota();

    $paths = ServiceProvider::pathsToPublish(null, 'nadota-config');

    expect(array_map('realpath', array_keys($paths)))->toBe([realpath(dirname(__DIR__, 3) . '/config/nadota.php')]);
});

it('publishes the config through the documented --provider=NadotaServiceProvider --tag=nadota-config command', function () {
    audBootNadota();

    expect(ServiceProvider::pathsToPublish(NadotaServiceProvider::class, 'nadota-config'))->not->toBeEmpty();
});

it('ships the provider stub it offers under the nadota-provider tag', function () {
    audBootNadota();

    $sources = array_keys(ServiceProvider::pathsToPublish(null, 'nadota-provider'));

    expect($sources)->toHaveCount(1)
        ->and(file_exists($sources[0]))->toBeTrue();
});

it('scans the resources directory in production too, with no key_resources_cache setting', function () {
    // AUD-033: the cache key was only ever checked, never written; it is gone from the config.
    config()->set('app.env', 'production');

    audBootNadota();

    expect(config('nadota.key_resources_cache'))->toBeNull()
        ->and(ResourceManager::exists('menu-alpha'))->toBeTrue();
});

it('boots with an absolute resources path', function () {
    audBootNadota(['path_resources' => dirname(__DIR__, 3) . '/tests/Fixtures/Menu']);

    expect(ResourceManager::exists('menu-alpha'))->toBeTrue();
});

it('boots when the resources directory does not exist yet', function () {
    audBootNadota(['path_resources' => 'app/Nadota']); // does not exist under the package root

    expect(ResourceManager::exists('action-event'))->toBeTrue();
});

it('loads its texts under the nadota:: namespace, in en and es', function () {
    audBootNadota();

    expect(__('nadota::export.not_enabled', [], 'en'))->toBe('Export is not enabled for this resource.')
        ->and(__('nadota::export.not_enabled', [], 'es'))->toBe('La exportación no está habilitada para este recurso.')
        // A locale the package does not ship falls back to the app's fallback_locale (en)
        ->and(__('nadota::export.not_enabled', [], 'fr'))->toBe('Export is not enabled for this resource.')
        // export.php and actions.php come from the same lang/ directory
        ->and(__('nadota::export.no_exporter', ['format' => 'pdf'], 'en'))->toBe("No exporter is available for the format 'pdf'.")
        ->and(__('nadota::export.no_exporter', ['format' => 'pdf'], 'es'))->toBe("No hay un exportador disponible para el formato 'pdf'.")
        ->and(__('nadota::actions.failed', [], 'en'))->toBe('The action could not be completed.')
        ->and(__('nadota::actions.failed', [], 'es'))->toBe('No se pudo completar la acción.')
        ->and(__('nadota::actions.failed', [], 'fr'))->toBe('The action could not be completed.')
        ->and(__('nadota::files.not_stored', [], 'en'))->toBe('The file could not be saved. Try again.')
        ->and(__('nadota::files.not_stored', [], 'es'))->toBe('No se pudo guardar el archivo. Intenta otra vez.');
});

it('publishes its texts under the nadota-lang tag, to lang/vendor/nadota', function () {
    audBootNadota();

    $paths = ServiceProvider::pathsToPublish(NadotaServiceProvider::class, 'nadota-lang');

    expect(array_map('realpath', array_keys($paths)))->toBe([realpath(dirname(__DIR__, 3) . '/lang')])
        ->and(array_values($paths))->toBe([app()->langPath('vendor/nadota')]);
});

it('lets the application override a text in lang/vendor/nadota/{locale}/export.php', function () {
    $appLang = sys_get_temp_dir() . '/nadota-lang-' . uniqid();
    mkdir("{$appLang}/vendor/nadota/es", 0777, true);
    file_put_contents(
        "{$appLang}/vendor/nadota/es/export.php",
        "<?php return ['too_many_records' => 'Máximo :limit filas (hay :count).'];"
    );

    try {
        audBootNadota();
        app('translator')->getLoader()->addPath($appLang); // the application's lang_path()

        expect(__('nadota::export.too_many_records', ['count' => 3, 'limit' => 2], 'es'))->toBe('Máximo 2 filas (hay 3).')
            // the keys the application did not override keep the package text
            ->and(__('nadota::export.not_enabled', [], 'es'))->toBe('La exportación no está habilitada para este recurso.');
    } finally {
        @unlink("{$appLang}/vendor/nadota/es/export.php");
        @rmdir("{$appLang}/vendor/nadota/es");
        @rmdir("{$appLang}/vendor/nadota");
        @rmdir("{$appLang}/vendor");
        @rmdir($appLang);
    }
});
