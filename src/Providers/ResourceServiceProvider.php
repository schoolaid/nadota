<?php

namespace SchoolAid\Nadota\Providers;

use Exception;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\ServiceProvider;
use SchoolAid\Nadota\NadotaService;
use SchoolAid\Nadota\ResourceManager;

class ResourceServiceProvider extends ServiceProvider
{
	/**
	 * @throws Exception
	 */
	public function boot(): void
	{
		$this->registerMigrations();

		$this->registerResources();
	}

	/**
	 * Register the package migrations (action events audit table).
	 *
	 * Loaded automatically so `php artisan migrate` creates the
	 * `action_events` table out of the box. Skipped when action event
	 * tracking is disabled, so applications that don't use it don't get
	 * the table.
	 */
	protected function registerMigrations(): void
	{
		if (!config('nadota.action_events.enabled', true)) {
			return;
		}

		$this->loadMigrationsFrom(__DIR__ . '/../../database/migrations');
	}

	/**
	 * @throws Exception
	 */
	protected function registerResources(): void
	{
		ResourceManager::registerResource(Config::get('nadota.path_resources', 'app/Nadota'));

		// Register built-in resources
		$this->registerBuiltInResources();

		// Apply resource exclusions
		$excluded = NadotaService::getExcludedResources();
		if (!empty($excluded)) {
			ResourceManager::removeResourcesByClass($excluded);
		}
	}

	/**
	 * Register built-in package resources
	 * @throws Exception
	 */
	protected function registerBuiltInResources(): void
	{
		// Register ActionEventResource if action tracking is enabled
		if (config('nadota.action_events.enabled', true)) {
			ResourceManager::registerResourceClass(\SchoolAid\Nadota\Resources\ActionEventResource::class);
		}
	}
}
