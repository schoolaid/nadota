# Actions

Run custom operations against one or more selected resource records (or no records at all) from the index and detail views.

Actions are PHP classes registered on a resource. The frontend lists them, optionally collects field input, then posts back to execute. The server authorizes each model, runs your `handle()` method, logs an [action event](action-events.md), and returns a typed response telling the frontend what to do next.

## Defining an action

Create a class that extends `SchoolAid\Nadota\Http\Actions\Action` and implement `handle()`:

```php
<?php

namespace App\Nadota\Actions;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;
use SchoolAid\Nadota\Http\Actions\Action;
use SchoolAid\Nadota\Http\Actions\ActionResponse;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;

class ActivateUsers extends Action
{
    protected ?string $name = 'Activate';

    public function handle(Collection $models, NadotaRequest $request): mixed
    {
        $models->each->update(['active' => true]);

        return Action::message("Activated {$models->count()} users.");
    }
}
```

`handle()` receives a `Collection` of the authorized models and the current request. Whatever you return is normalized into an [`ActionResponse`](#response-types); returning `null` yields a default success message (`Action executed successfully.`).

### Registering actions on a resource

Override `actions()` on your resource and return action instances built with `make()`:

```php
public function actions(NadotaRequest $request): array
{
    return [
        ActivateUsers::make(),
        SendEmail::make()->onlyOnDetail(),
        DeleteForever::make(),
    ];
}
```

### Action key and name

- **Key** — `getKey()` returns the kebab-cased class basename (`App\Nadota\Actions\ActivateUsers` → `activate-users`, `SendReminder` → `send-reminder`). This is the `{actionKey}` used in URLs and in the `action:<key>` event name. Two actions of the same resource with the same basename (different namespaces) share a key and the first registered wins: override `public static function getKey(): string` on one of them. Before 1.8 the key was pluralised (`send-reminders`).
- **Name** — `name()` returns the `$name` property, or a humanized class basename when unset (`ActivateUsers` → `Activate Users`).

### Visibility

By default an action shows on both index and detail. Control this fluently:

| Method | Effect |
|--------|--------|
| `onlyOnIndex()` | Show on index only |
| `onlyOnDetail()` | Show on detail only |
| `showOnTableRow()` | Show on both (default). Unlike Nova's method of the same name it adds no inline row action |

The actions listing endpoint filters by the `context` query parameter (`index` or `detail`) using `showOnIndex()` / `showOnDetail()`.

### Confirmation and buttons

```php
ActivateUsers::make()
    ->withConfirmation('Activate the selected users?')
    ->setConfirmButtonText('Yes, activate')
    ->setCancelButtonText('No');
```

| Method | Property | Default |
|--------|----------|---------|
| `withConfirmation(string)` | `confirmText` | `null` |
| `setConfirmButtonText(string)` | `confirmButtonText` | `Run Action` |
| `setCancelButtonText(string)` | `cancelButtonText` | `Cancel` |

When `confirmText` is `null` the frontend can skip the confirmation step.

### Icon

```php
ActivateUsers::make()->icon('CheckCircle');
```

`icon` is only included in the serialized payload when explicitly set.

### Authorization

By default every action authorizes for every model. Provide a closure with `canRun()` to filter:

```php
DeleteForever::make()->canRun(function (NadotaRequest $request, Model $model) {
    return $request->user()->can('forceDelete', $model);
});
```

The selected records are loaded through the resource's `getQuery()` (ids it hides behave as unknown ids). During execution the service calls `authorizedToRun($request, $model)` per model and only passes authorized models to `handle()`. If no model is authorized and the action is not standalone, a `danger` response is returned: `You are not authorized to run this action on the selected resources.`, or `The selected resources were not found.` when no id matched a record.

## Action fields

Actions can collect input before running. Override `fields()` and return Nadota field instances:

```php
use SchoolAid\Nadota\Http\Fields\Input;
use SchoolAid\Nadota\Http\Fields\Textarea;

public function fields(NadotaRequest $request): array
{
    return [
        Input::make('Subject', 'subject')->rules('required', 'string', 'max:255'),
        Textarea::make('Message', 'message')->rules('required'),
    ];
}
```

The submitted values arrive in the request and can be read inside `handle()`:

```php
public function handle(Collection $models, NadotaRequest $request): mixed
{
    $subject = $request->input('subject');
    $message = $request->input('message');
    // ...
}
```

Fields are serialized via each field's `toArray()` both in the actions listing (`fields` key) and through the dedicated [fields endpoint](#endpoints).

Before `handle()` runs, the request is validated against the fields' rules (`rules()`, `required()`, custom `validationMessages()`), as the store/update services do. A failure answers `422 { "message": "...", "errors": { "subject": ["..."] } }` and nothing runs or is logged.

### Fields that depend on the record

When the frontend names the records the action will run on (`resources[]` on the [actions and fields endpoints](#endpoints), the same ids it posts to execute), `fields()` can read them:

| Method | Returns |
|--------|---------|
| `$this->selectedModels()` | `Collection` of the named records (empty when the request named none) |
| `$this->selectedModel()` | the record when exactly one was named, otherwise `null` |

Use it to open the form with the record's current state, so confirming without looking does not overwrite it:

```php
public function fields(NadotaRequest $request): array
{
    $tenant = $this->selectedModel();

    return [
        Toggle::make('MCP access', 'mcp_enabled')->default((bool) $tenant?->mcp_enabled),
        Toggle::make('MCP write access', 'mcp_write_enabled')->default((bool) $tenant?->mcp_write_enabled),
    ];
}
```

`fields()` keeps its signature, so actions that ignore the records keep working, and `selectedModel()` is `null` when the actions are listed without records (index toolbar, bulk selection). The same records are available while the execute request is validated and in `handle()`'s `$models`.

## Destructive actions

Extend `SchoolAid\Nadota\Http\Actions\DestructiveAction` for operations that the frontend should style as dangerous and confirm by default:

```php
use SchoolAid\Nadota\Http\Actions\DestructiveAction;

class DeleteForever extends DestructiveAction
{
    public function handle(Collection $models, NadotaRequest $request): mixed
    {
        $models->each->forceDelete();

        return Action::message('Records permanently deleted.');
    }
}
```

`DestructiveAction` simply presets:

- `destructive = true`
- `confirmButtonText = 'Delete'`
- `confirmText = 'Are you sure you want to run this action?'`

You can also mark any action destructive at runtime with `->destructive()`.

## Standalone actions

Standalone actions run without any selected records — useful for imports, global report generation, or seeding.

```php
ImportData::make()->standalone();
```

When standalone, the execute endpoint accepts an empty `resources` array. `handle()` then receives an empty collection (no models to authorize), so drive the logic from the request payload instead.

## Custom-component actions

Point the frontend at a custom UI component (wizard, upload, etc.) instead of the default action modal:

```php
ImportData::make()
    ->standalone()
    ->component('ActionImportWizard');
```

The `component` key is only present in the payload when explicitly set; otherwise the frontend should fall back to its default action component.

## Response types

Return one of the static `ActionResponse` factories (also exposed as static helpers on `Action`). The `type` field tells the frontend how to react.

| Helper | `type` | Extra fields | Frontend behavior |
|--------|--------|--------------|-------------------|
| `Action::message($text)` | `message` | `message` | Success toast (stays until closed if it is long); refresh list |
| `Action::danger($text)` | `danger` | `message` | Error toast that stays until closed; do not refresh |
| `Action::redirect($url)` | `redirect` | `url` | Navigate to URL |
| `Action::download($url, $name)` | `download` | `url`, `filename` | Trigger file download |
| `Action::openInNewTab($url)` | `openInNewTab` | `url`, `openInNewTab: true` | Open URL in a new tab |

Attach arbitrary payload with `withData()`:

```php
return Action::message('Done')->withData(['processed' => 42]);
```

`ActionResponse::toArray()` filters out null/empty keys, so only the relevant fields appear:

```json
{
  "type": "download",
  "url": "/storage/exports/report.csv",
  "filename": "report.csv"
}
```

## Execution flow

`ActionExecutionService` orchestrates execution:

1. Resolve the action by key via `findAction()` (matches `getKey()` against the resource's registered actions).
2. Load the models for the submitted IDs through the resource's `getQuery()` (`whereKey(...)`), including trashed rows when the resource uses soft deletes, and hand them to the action (`selectedModels()`).
3. Validate the request against the rules of the action's fields (422 on failure, nothing runs).
4. Filter to authorized models via `authorizedToRun()`.
5. If nothing is authorized and the action is not standalone → `danger` response.
6. Call `handle($authorizedModels, $request)`.
7. Unless `nadota.action_events.enabled` is `false`, log an [action event](action-events.md) per affected model (`action:<key>`). A standalone action run with no models selected logs a single event against the resource's model class with a null `model_id`. If `handle()` throws, the events are logged with status `failed` and the exception message, and the exception is rethrown.
8. Normalize the return value to an `ActionResponse`.

A batched variant, `executeBatched()`, chunks the IDs (default 100) for large datasets and logs per batch; it validates the fields once before the first batch. When a batch throws, the batches before it stay logged as `finished`, the failing one is logged as `failed`, and the rest are not run. It is available on the service but is not wired to the default execute endpoint.

## Endpoints

All routes are under the API prefix (`nadota-api` by default) and the `{resourceKey}/resource` group. See [API routes](../api/routes.md) and [API responses](../api/responses.md).

### List actions

```http
GET /nadota-api/{resourceKey}/resource/actions?context=index
GET /nadota-api/{resourceKey}/resource/actions?context=detail&resources[]=42
```

`context` is `index` (default) or `detail`. Requires the `viewAny` ability. `resources[]` (optional) names the records the actions will run on; see [Fields that depend on the record](#fields-that-depend-on-the-record) and [Endpoints with records](#endpoints-with-records).

```json
{
  "actions": [
    {
      "key": "activate-users",
      "name": "Activate",
      "fields": [],
      "showOnIndex": true,
      "showOnDetail": true,
      "destructive": false,
      "standalone": false,
      "confirmText": null,
      "confirmButtonText": "Run Action",
      "cancelButtonText": "Cancel"
    }
  ]
}
```

### Get action fields

```http
GET /nadota-api/{resourceKey}/resource/actions/{actionKey}/fields
GET /nadota-api/{resourceKey}/resource/actions/{actionKey}/fields?resources[]=42
```

```json
{
  "fields": [
    { "label": "Subject", "attribute": "subject", "type": "text", "rules": ["required", "string", "max:255"] }
  ]
}
```

Returns `404 { "message": "Action not found." }` for an unknown key.

### Endpoints with records

Both `GET …/actions` and `GET …/actions/{actionKey}/fields` accept `resources[]`, the ids the action will run on (the detail view sends its record; a bulk selection may send several). The package loads them through the resource's `getQuery()` (soft-deleted rows included when the resource uses soft deletes, as execute does), requires `view` on each, and hands them to every listed action before `fields()` is called. Without `resources[]` the responses are unchanged.

```http
GET /nadota-api/tenant/resource/actions?context=detail&resources[]=42
```

```json
{
  "actions": [
    {
      "key": "set-mcp-access",
      "name": "MCP access",
      "fields": [
        {
          "key": "mcp_enabled",
          "label": "MCP access",
          "attribute": "mcp_enabled",
          "type": "boolean",
          "component": "FieldToggle",
          "default": true,
          "required": false,
          "rules": [],
          "...": "the rest of the field's toArray()"
        },
        {
          "key": "mcp_write_enabled",
          "attribute": "mcp_write_enabled",
          "type": "boolean",
          "default": false,
          "...": "…"
        }
      ],
      "showOnIndex": false,
      "showOnDetail": true,
      "destructive": false,
      "standalone": false,
      "confirmText": null,
      "confirmButtonText": "Run Action",
      "cancelButtonText": "Cancel"
    }
  ]
}
```

The fields carry the record's state in `default` (the field's `value` key is not added: action fields are a form, not a view of the record). Errors:

| Case | Status | Body |
|------|--------|------|
| `resources` is not a list of ids (`resources=1`, nested arrays) | 422 | `{ "message": "...", "errors": { "resources": [...] } }` |
| an id matches no record, or `getQuery()` hides it | 404 | `{ "message": "Resource not found." }` |
| the policy denies `view` on a named record | 403 | the framework's 403 body |
| the policy denies `viewAny` | 403 | as before |

### Execute an action

```http
POST /nadota-api/{resourceKey}/resource/actions/{actionKey}
Content-Type: application/json

{
  "resources": [1, 2, 3],
  "subject": "Important update",
  "message": "..."
}
```

- `resources` — array of record IDs. Required unless the action is standalone; otherwise responds `422 { "message": "No resources selected." }`. A value that is not a list of ids answers 422 with `errors.resources`.
- Any action field values are sent alongside `resources`; they are validated against the fields' rules (422 with `errors`).

Success returns the `ActionResponse` body (HTTP 200). Exceptions thrown by `handle()`:

- a `ValidationException` answers 422 with its `errors`; an HTTP exception (`abort(403)`), `AuthorizationException`, `AuthenticationException` or `ModelNotFoundException` keeps its own status;
- anything else is reported to the exception handler (logged) and answered `500 { "type": "danger", "message": "The action could not be completed." }`. That text is `nadota::actions.failed`, in the request locale (`es`: «No se pudo completar la acción.»; see [Installation](../getting-started/installation.md) to change it); `ActionController::FAILURE_MESSAGE` holds the key, so a controller bound over `ActionController` can override the constant with its own key or text. The exception message is sent instead only when `app.debug` is `true`. A `failed` action event with the message has already been logged either way. The Vue frontend (`@schoolaid/nadota-vue` ≥ 2.1.4) shows this `message` in its error toast for any status code, so keep whatever an action puts in `message` fit for the user.

An unknown key returns `404 { "message": "Action not found." }`.

## Related

- [Action events](action-events.md) — what gets logged when actions run
- [Authorization](authorization.md) — resource and action abilities
- [API routes](../api/routes.md) and [API responses](../api/responses.md)
