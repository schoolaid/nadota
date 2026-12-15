<?php

namespace SchoolAid\Nadota;

use Illuminate\Support\ServiceProvider;
use SchoolAid\Nadota\Mcp\McpServiceProvider;
use SchoolAid\Nadota\Providers\RouteServiceProvider;
use SchoolAid\Nadota\Providers\ServiceBindingServiceProvider;
use SchoolAid\Nadota\Providers\ResourceServiceProvider;

class NadotaServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        // Merged before anything reads the config: the routes read nadota.middlewares while booting,
        // and an app that did not publish config/nadota.php must still get the defaults there.
        $this->mergeConfigFrom(__DIR__ . '/../config/nadota.php', 'nadota');

        $this->app->register(ServiceBindingServiceProvider::class);
        $this->app->register(McpServiceProvider::class);
    }

    public function boot(): void
    {
        // nadota::export.* (the export refusals) and nadota::actions.* (the generic 500 of a failed
        // action); an application overrides them in lang/vendor/nadota
        $this->loadTranslationsFrom(__DIR__ . '/../lang', 'nadota');

        if ($this->app->runningInConsole()) {
            $this->registerPublishing();
        }

        $this->app->register(RouteServiceProvider::class);
        $this->app->register(ResourceServiceProvider::class);
    }

    /**
     * Registered here, not in a sub-provider, so `vendor:publish --provider="SchoolAid\Nadota\NadotaServiceProvider"` finds them.
     */
    protected function registerPublishing(): void
    {
        $this->publishes([
            __DIR__ . '/../stubs/NadotaServiceProvider.stub' => app_path('Providers/NadotaServiceProvider.php'),
        ], 'nadota-provider');

        $this->publishes([
            __DIR__ . '/../config/nadota.php' => config_path('nadota.php'),
        ], 'nadota-config');

        $this->publishes([
            __DIR__ . '/../lang' => $this->app->langPath('vendor/nadota'),
        ], 'nadota-lang');
    }
}
