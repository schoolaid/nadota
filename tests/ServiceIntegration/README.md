# Service Integration Tests

Tests that drive one service (store, update, show, options, attachments, action
events…) end to end against a real database, without going through HTTP. They
run under Testbench with the rest of the suite (`composer test`), on the same
SQLite `:memory:` connection set up by `tests/TestCase.php`:

```bash
./vendor/bin/pest tests/ServiceIntegration
```

## How they differ from the other suites

- `tests/Unit/` — one class in isolation; a database only when the class itself
  queries.
- `tests/ServiceIntegration/` — a service resolved from the container, the
  fixture domain's tables (`Tests\Fixtures\FixtureSchema::create()`) or the legacy
  `test_models` schema, and real models/factories.
- `tests/Feature/Http/` — real HTTP requests through the routes
  (`Tests\Concerns\InteractsWithNadotaApi`).

See [`docs/testing/README.md`](../../docs/testing/README.md) for the conventions
every test follows.
