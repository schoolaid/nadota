# Audit — Actions

Functional audit of resource actions. First written against Nadota 1.3.0 (2026-11-02); **checked again
against the code on 2026-11-28** (1.7.1 plus the `audit/ops` fixes, i.e. Unreleased): lifecycle,
authorization, events, response contract, what is tested, and the issues. Issues are described in full
in [`docs/testing/findings/audit.md`](../testing/findings/audit.md) and
[`ops.md`](../testing/findings/ops.md). HTTP tests live in `tests/Feature/Http/Actions`; unit tests for
the base classes, the controller (called directly) and the service in `tests/Unit/Actions`.

## Purpose

Run custom code against selected records (or none, for standalone actions) from the index or detail
view, optionally collecting input first, and tell the frontend what to do next.

## Pieces

| Piece | File | Role |
|-------|------|------|
| Contract | `src/Contracts/ActionInterface.php` | key, name, handle, fields, authorizedToRun, show flags, `isDestructive`, `isStandalone`, texts, toArray |
| Base class | `src/Http/Actions/Action.php` | Defaults, fluent setters, selected records (`selectedModels()` / `selectedModel()`), serialization, static response helpers |
| Preset | `src/Http/Actions/DestructiveAction.php` | `destructive = true`, button `Delete`, default confirmation text |
| Response | `src/Http/Actions/ActionResponse.php` | Typed response (`message`, `danger`, `redirect`, `download`, `openInNewTab`) |
| Service | `src/Http/Services/ActionExecutionService.php` | Find, load models (through `getQuery()`), hand them to the action, validate fields, authorize, run, log, normalise |
| Controller | `src/Http/Controllers/ActionController.php` | `index`, `fields`, `execute`; exception mapping |
| Routes | `routes/api.php:26-28` | `GET /actions`, `GET /actions/{actionKey}/fields`, `POST /actions/{actionKey}` |
| Logging | `src/Http/Services/ActionEventService.php`, `src/Events/ActionLogged.php`, `src/Jobs/LogActionEvent.php` | `action_events` rows and the `ActionLogged` event |

Actions also appear in `GET /{resourceKey}/resource/config` (index-visible ones, without records).

## Lifecycle

```mermaid
sequenceDiagram
    participant FE as Frontend
    participant C as ActionController
    participant S as ActionExecutionService
    participant A as Action
    participant L as ActionEventService

    FE->>C: GET /actions?context=index|detail[&resources[]=id]
    C->>C: validateResource (404) · authorized('viewAny') (403) · resources must be a list of ids (422)
    C->>S: resolveSelectedModels(ids): getQuery()->whereKey(ids) (+withTrashed) · 404 if any id missing · authorized('view', model) (403)
    C->>A: withSelectedModels(models) for each listed action
    C-->>FE: { actions: [toArray()…] } filtered by showOnIndex()/showOnDetail()

    FE->>C: GET /actions/{key}/fields[?resources[]=id]
    C->>S: findAction(key) — first action whose getKey() matches
    C-->>FE: { fields: [...] } (same record handling) or 404 "Action not found."

    FE->>C: POST /actions/{key} { resources: [ids], ...field values }
    C->>C: authorized('viewAny') · findAction → 404 · resources list of ids (422)
    C->>C: resources empty && !standalone → 422 "No resources selected."
    C->>S: execute(request, action, ids)
    S->>S: getQuery()->whereKey(ids) (+withTrashed if soft deletes)
    S->>A: withSelectedModels(models)
    S->>S: validate request against fields() rules → ValidationException (422 errors)
    S->>A: authorizedToRun(request, model) per model (canRun closure, default true)
    alt nothing authorized and not standalone
        S-->>C: danger "The selected resources were not found." (no model) / "You are not authorized…"
    else
        S->>A: handle(authorizedModels, request)
        alt handle() throws
            S->>L: logAction('action:'+key, status failed, exception message) per model (if action_events.enabled)
            S-->>C: rethrow
            C-->>FE: Validation/HTTP/Authorization/Authentication/ModelNotFound → their status; else report() + 500 { type: danger, message: generic, raw only with app.debug }
        else
            S->>L: logAction('action:'+key, status finished) per model, or once with no model (standalone) (if action_events.enabled)
            S-->>C: result instanceof ActionResponse ? result : message("Action executed successfully.")
            C-->>FE: 200 result->toArray()
        end
    end
```

## Authorization

| Check | Where | Notes |
|-------|-------|-------|
| Resource key exists | controller constructor (`validateResource`, skipped in console) | 404 |
| Policy `viewAny` on the model | every controller method | 403 |
| Policy `view` on each record named in `resources[]` | `index` / `fields` only | 403; the fields may show the record's state |
| Resource query scoping (`getQuery()`) | records named on any of the three routes | ids it hides behave as unknown ids (404 on index/fields, "not found" danger on execute) |
| `canRun(fn (NadotaRequest $request, Model $model) => bool)` | `Action::authorizedToRun()` per loaded model | default: every model allowed. Unauthorized models are silently dropped |
| Per-model policy (`update`, `delete`, `runAction`…) on execute | — | **not checked** — authorize inside `canRun()` |
| Standalone with selected-but-unauthorized models | service | runs `handle()` with an empty collection (the "nothing authorized" guard is skipped for standalone actions) |

## Fields and validation

- `fields(NadotaRequest $request)` keeps its signature. The records named in `resources[]` reach it through
  `$this->selectedModels()` (Collection, empty without records) and `$this->selectedModel()` (the record
  when exactly one was named, else `null`) — on the actions list, the fields endpoint and while the
  execute request is validated. Use it to set a field's `default` to the record's current state
  (MarketAid D5 / Toggle-3); the contract is in [the actions guide](../guides/actions.md#endpoints-with-records).
- Before `handle()`, the request is validated against the fields' rules (`getRulesFor(false)` /
  `getRules()`, nested rules, `validationMessages()`) with `ProcessesFields::buildValidationRules()`, the
  same builder store/update use. `executeBatched()` validates once before the first batch.

## Events and logging

- One `action_events` row per handled model, `name = "action:<key>"`, `actionable_type` = resource class,
  `status` `finished` or `failed` (with `exception` = message; of a database error, only its class and codes,
  never its SQL). A standalone run without models logs one
  row against `new $resource->model` with `model_id` null. Nothing is logged when
  `action_events.enabled` is `false`.
- `fields` = the whole request payload (`resources` included), sanitized by `action_events.exclude_fields`
  (when `track_fields` is on).
- `ActionLogged` is dispatched when `action_events.dispatch_events` is true; with `action_events.queue`
  the row is written by the `LogActionEvent` job and the returned event is an unsaved instance.
- `GET /{id}/action-events` labels these events by their key (`action:activate-students` → `Activate Students`).

## Response contract

`ActionResponse::toArray()` drops `null` values, `openInNewTab: false` and empty `data`:

| Factory | JSON |
|---------|------|
| `message($text)` | `{ "type": "message", "message": "…" }` |
| `danger($text)` | `{ "type": "danger", "message": "…" }` |
| `redirect($url)` | `{ "type": "redirect", "url": "…" }` |
| `download($url, $name)` | `{ "type": "download", "url": "…", "filename": "…" }` |
| `openInNewTab($url)` | `{ "type": "openInNewTab", "url": "…", "openInNewTab": true }` |
| `->withData([...])` | adds `"data": {…}` (merged across calls, later keys win) |
| `new ActionResponse('custom')` | `{ "type": "custom" }` — any type string is accepted |

All factories are mirrored as static helpers on `Action` (`Action::message()` …).

HTTP status: 200 for every `ActionResponse` (including `danger`); 404 unknown key; 422 no resources,
`resources` not a list of ids, or failed field rules (`errors`); a `ValidationException`, HTTP exception,
`AuthorizationException`, `AuthenticationException` or `ModelNotFoundException` thrown by `handle()` keeps
its own status; anything else is reported and answered `500 { "type": "danger", "message": "The action
could not be completed." }` (the raw message only with `app.debug`); 403 from `viewAny` (and `view` with
records on the GET routes).

## Action definition (serialized shape)

`Action::toArray($request)`:

```json
{
  "key": "activate-students",
  "name": "Activate Students",
  "fields": [ { "key": "reason", "type": "textarea", "…": "…" } ],
  "showOnIndex": true,
  "showOnDetail": true,
  "destructive": false,
  "standalone": false,
  "confirmText": null,
  "confirmButtonText": "Run Action",
  "cancelButtonText": "Cancel"
}
```

`component` and `icon` are added only when set. `DestructiveAction` changes `destructive` → `true`,
`confirmButtonText` → `Delete`, `confirmText` → `Are you sure you want to run this action?`.

| API | Default | Notes |
|-----|---------|-------|
| `getKey()` | `Str::kebab(class_basename(static::class))` | `SendReminder` → `send-reminder` (was pluralised before Unreleased); override for same-basename actions on one resource |
| `name()` | `$name` ?? `Str::headline(class_basename())` | |
| `onlyOnIndex()` / `onlyOnDetail()` / `showOnTableRow()` | both shown | `showOnTableRow()` = index + detail (no inline row action, unlike Nova) — kept, documented |
| `destructive(bool)`, `standalone(bool)` | false | |
| `withConfirmation()`, `setConfirmButtonText()`, `setCancelButtonText()` | `null`, `Run Action`, `Cancel` | |
| `component()`, `icon()` | `null` | omitted from JSON when null |
| `canRun(Closure)` | allow all | receives `(NadotaRequest, Model)` |
| `fields()` | `[]` | serialized with each field's `toArray()`; rules enforced on execute |
| `selectedModels()` / `selectedModel()` / `withSelectedModels()` | empty / `null` | the records named in `resources[]` |
| `make(...$arguments)` | `new static(...$arguments)` | forwards constructor arguments |

## Extension points

```php
class SetMcpAccess extends Action
{
    protected ?string $name = 'MCP access';
    protected bool $showOnIndex = false;

    public function fields(NadotaRequest $request): array
    {
        $tenant = $this->selectedModel();   // null without a record

        return [
            Toggle::make('MCP access', 'mcp_enabled')->default((bool) $tenant?->mcp_enabled),
            Select::make('Mode', 'mode')->options(['read' => 'Read', 'write' => 'Write'])->rules(['required']),
        ];
    }

    public function handle(Collection $models, NadotaRequest $request): mixed
    {
        $models->each->update(['mcp_enabled' => $request->boolean('mcp_enabled')]);

        return Action::message('Saved');
    }
}
```

`ActionExecutionService::executeBatched()` (chunks of 100, per-batch logging) stays available for custom
controllers and jobs; no route uses it (decision: kept, documented).

## Test coverage

| Behaviour | Test |
|-----------|------|
| `toArray()` keys and defaults, fields serialization, optional `component`/`icon`, name fallback, visibility toggles, destructive/standalone, confirm texts, `canRun`/`authorizedToRun`, `make(...$args)`, static helpers, singular/distinct keys, `isStandalone` in the interface, selected records | `tests/Unit/Actions/ActionTest.php` |
| `DestructiveAction` presets, subclass overrides, fluent overrides | `tests/Unit/Actions/DestructiveActionTest.php` |
| Every `ActionResponse` type, `withData()` merging, null filtering, custom type, `Arrayable`/`JsonSerializable` | `tests/Unit/Actions/ActionResponseTest.php` |
| Controller: context filter, 403 `viewAny`, fields + 404, execute 404 / 422 / standalone / 500, field rules, `ValidationException` / `HttpException` status | `tests/Unit/Actions/ActionControllerTest.php` |
| Service: `canRun` filtering, danger when none authorized, standalone, default message, trashed models, tracking switch, custom primary key, query scoping | `tests/Unit/Actions/ActionExecutionTest.php` |
| Logging per model / failed / standalone / batched | `tests/Unit/Services/ActionExecutionServiceTest.php` |
| No row values in the log or in `exception` when a query fails | `tests/ServiceIntegration/ActionEventFailureTest.php` |
| HTTP: list/fields/execute, validation 422, exception mapping (422/403/404/500, `app.debug`, report), records on index/fields (default from the record, 404, 403 `view`, 422) | `tests/Feature/Http/Actions/ActionControllerTest.php` |

Fixtures: `tests/Fixtures/Actions/` — `SendReminder` / `SendReminders` (key collision), `ArchiveStudents`
(required field), `SendGuardianEmail` (always throws), `SetStudentActive` (Toggle defaulting to the
record), `FailWithException` (exception mapping), `ActivateStudents`, `PurgeInactiveStudents`,
`ReplyWithResponseType`.

## Issues

| ID | Summary | Status |
|----|---------|--------|
| [AUD-021](../testing/findings/audit.md#aud-021--action-field-rules-are-never-validated) / OPS-004 | Action field rules never validated | fixed (Unreleased) |
| [AUD-022](../testing/findings/audit.md#aud-022--actioncontroller-turns-every-exception-into-a-500-with-the-raw-message) / OPS-015 | Every exception becomes a 500 with the raw message | fixed (Unreleased) |
| [AUD-023](../testing/findings/audit.md#aud-023--action-keys-are-pluralised-and-can-collide-docs-describe-fqcn-keys) | Pluralised, colliding keys; docs describe FQCN keys | fixed (Unreleased, breaking for singular basenames) |
| [AUD-024](../testing/findings/audit.md#aud-024--action-runs-are-logged-even-with-action_eventsenabled--false) | Logged even with tracking disabled | fixed (Unreleased) |
| [AUD-025](../testing/findings/audit.md#aud-025--action-targets-are-loaded-by-raw-id-bypassing-the-key-name-and-getquery-scoping) / OPS-010 | Raw `id` lookup bypasses key name and scoping | fixed (`d6f7437`) |
| [AUD-026](../testing/findings/audit.md#aud-026--actioninterface-misses-methods-the-service-and-controller-call) | `ActionInterface` incomplete | fixed (`isStandalone()`) |
| [AUD-027](../testing/findings/audit.md#aud-027--action-api-naming-doubts) | Naming doubts (`showOnTableRow`, `make()`, `executeBatched`) | `make()` forwards arguments; the other two kept and documented |
| OPS-016 | Scalar `resources` is a 500 | fixed (422) |
| MarketAid D5 / Toggle-3 | Actions open with their Toggles off | fixed: `resources[]` on index/fields + `selectedModel()` |
