# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Versions not listed below shipped without changelog entries; see the git tags for their contents.

## [Unreleased]

### Fixed
- Frontend: adding to a relation something it already has no longer says «undefined elemento(s) agregado(s)». It says «Ya estaban agregados» / «Already added» (`nadota.alreadyAttached`), also with an earlier server.
- Backend: the answer to an attach where every item was already there carries `"count": 0`, like the others.

## [2.2.1] - 2027-01-01

### Fixed
- Frontend: an action the server refuses, or whose dialog cannot be loaded, no longer shows the package's or Laravel's fixed English text («Resource not found.», «The selected resources were not found.», «You are not authorized to run this action on the selected resources.», «This action is unauthorized.», «Action not found.», «No resources selected.», «No query results for model […]», which also showed the model's class). It says the same in the panel's language: `nadota.recordNotFound`, `nadota.recordsNotFound`, `nadota.actionNotAuthorized`, `nadota.noRecordsSelected` and `nadota.actionNoLongerAvailable`. A reason written by the application is shown as it comes. The server's answers do not change.
- Frontend: an action that ends without a message of its own no longer shows the fixed English «Action executed successfully.»: it shows «Acción completada» / «Action completed», in the chosen language.
- Backend: the history no longer gives the SQL of a database error, with the values of the row, to whoever opens a record. Events saved before 2.1.9 still have it in `action_events.exception`; `ActionEvent` now reads that column without it (`SQLSTATE[22001] 1406`), in the record's history, in the `action-event` resource and in its export. The column itself is not changed. An application that reads the table with its own model can use `ActionEvent::withoutRowValues($text)`.
- Backend: an error of another class that repeats a database error's message is also stored and logged with the codes only.
- Backend/Frontend: a change whose history row could not be saved is not shown as a failed edit. Since 2.1.9 its text no longer named the table, which is how the screen recognized it. The text now ends with `(action_events)`, which the screens of earlier versions recognize too, and the screen also hides a failed create, edit, delete, restore, attach, detach or sync whatever its text says.
- Frontend: an action that failed because of the database reads «Error en la acción» in the history instead of the SQL or its codes, also with an earlier server. A reason written by the application is shown as it comes.
- Backend: an export (Excel and CSV) writes the option of a `Select` or `Status` in the language of whoever asks for it, like the headers. A label that is a translation key came out as the key (`order.status.pending`). A label without a translation, a value without an option and a field with `withoutTranslation()` are written as before.
- Backend: the yes/no cells of an export are no longer always `Yes` / `No` in English: they are `nadota::export.yes` and `nadota::export.no` («Sí» / «No» in Spanish). An application changes them in `lang/vendor/nadota/{locale}/export.php`.
- Backend: both keep the language the export was asked in, although the rows are written while the file is sent, when the application may have changed it (`Field::EXPORT_LOCALE`).
- **Upgrade note:** these cells change in files people already download. A spreadsheet or a program that looks for `Yes`, or for the key of a label, has to look for the new text. The labels must exist in the translations of the server, not only in those of the panel. A resource that needs the old cells overrides `formatExportValue()`, or uses `withoutTranslation()` in the field.
- Frontend: a confirmation dialog runs its action once. After a success the dialog stays in view for about 200 ms while it closes, with its button on again, so a second click ran the action again, also over several rows; and pressing the button just after Cancel ran the action that had been cancelled. Now, after the first click, the dialog does nothing until it is opened again. If the action fails, it stays open and can be tried again, as before. It covers the actions of `IndexView` (one row or several) and `ShowView`, the API actions with a dialog (fields, confirmation or a component of the app's own, and Enter in a field) and the dialog that adds items to a relation.
- Frontend: `IndexView` and `ShowView` know by themselves that the API action of their dialog is on its way, so its button is off even when the app does not pass `apiActions.isExecuting`.
- Frontend: an action that finishes after its dialog was closed and another one opened no longer closes the second dialog (`useIndexActions`, `useShowActions`).

## [2.2.0] - 2027-01-01

### Added
- Frontend: `@schoolaid/nadota-vue/brand`, the SchoolAid look shared by the panels: the face that opens the app and waits for a whole page (`brandOpening()` for Vite, `leaveOpening()`, `LoadingState`, `SaidFace`), 20 two-tone area icons (`drawnIcon()`), icon movements (`moveIcon()`, `installBrandMotion()`), `SuccessCheck`, `useCopy()` and `brand.css`. Each panel turns it on: see «Marca» in `frontend/README.md`.
- Frontend: `EmptyState` takes a `tone` (`brand`, `neutral`, `success`).

### Changed
- Frontend: a record that is opening shows the face and `nadota.openingRecord` (en «Opening the record…», es «Abriendo el registro…») instead of grey blocks.
- Frontend: without a `tone`, `EmptyState` takes its colour from its icon: blue, or grey for the icons of an error, of no results and of a missing permission (`triangle-alert`, `circle-alert`, `search-x`, `shield-off`, `shield-alert`, `lock`).
- Frontend: a list that fails to load says so (`nadota.errorLoading`), in grey, instead of claiming it has no records.
- **Upgrade note:** an app that shows an error with `EmptyState` and another icon has to pass `tone="neutral"`, or it turns blue.

### Fixed
- Frontend: the dialog of an action with fields, opened from a record's page, starts with the values the server has now. It used the defaults loaded with the page, so on a page left open it showed old values, and saving them undid what someone else had changed since. Now the actions are asked for again when the dialog opens: it shows a loader, with nothing to submit, until they arrive; if they fail, or the action is no longer offered (`nadota.actionNoLongerAvailable`), it says so and closes. What the person types is never replaced. Actions without fields do not change. `ShowView`'s `apiActions` takes an optional `refreshAction(key)`; `ResourceShow` passes it, and a view that does not pass it works as before.
- Frontend: the edit form (`ResourceEdit`, `useResourceEdit`) is only drawn with what the server has just answered. Opening a record again within a few minutes, when the new load failed or the browser had no signal, drew the form with the values of the previous visit, without saying so, and saving sent them over any newer change. Now there is a notice instead, `resources.formFailedToLoad` (en «This form's data couldn't be loaded. Try again.», es «No se pudieron cargar los datos de este formulario. Intenta otra vez.»), with `resources.return` and `nadota.common.retry`; a 403 says `resources.notAuthorizedForAction` and a 4xx with a reason says it. A first load that fails shows it too: the page used to stay blank. The create form (`ResourceCreate`, `useResourceCreate`) does the same.
- Frontend: nothing reloads a create or edit form while it is open. With the form open for more than 10 minutes, losing the signal and getting it back loaded it again and what had been typed was gone; an `invalidateQueries` that reached its query did the same at any time.
- **Upgrade note:** the query keys of both forms end with a number of their own for each opening (`['resource-edit', name, id, n]`, `['resource-create', name, ...params, n]`) and their answers are not kept after closing. Code that invalidates by the start of the key keeps working, but no longer reloads an open form (call `refetch()` for that); code that reads or writes those queries by the exact key finds nothing. `useResourceEdit` and `useResourceCreate` also return `loadFailed`. An app that draws its own form with them should show something when it is `true`.

## [2.1.9] - 2026-12-31

### Fixed
- An audit event that could not be saved no longer leaks the row to the log. The `LogActionEvent` job logged its whole payload (`original` and `changes` included), and the message of a `QueryException` carries the SQL with its values: it was logged, and stored in `action_events.exception`, by the job, `ActionEventService`, the attachment services, failed action runs and `markAsFailed()`. Now they keep the exception class and its codes (`ActionEvent::describeError()`, e.g. `Illuminate\Database\QueryException: SQLSTATE[22001] 1406`), and the job's log line has `action`, `batch_id`, `user_id`, `model_type` and `model_id` instead of `data`. Errors that do not come from the database keep their message. Log lines and events already written are not changed.
- Frontend: the toast of a failed export (`exportErrorMessage`) no longer shows axios' English «Request failed with status code 500»: a 5xx says `nadota.serverError` («Error del servidor» / «Server error») and a 4xx without a usable `message` (a proxy's HTML page) says `nadota.exportFailed` («La exportación falló» / «Export failed»). A 4xx with a `message` keeps showing it.
- Frontend: an export that fails from a resource's index no longer leaves an unhandled error behind its toast (`exportData` rethrows after calling `onExportError`, and `ResourceIndexContent` did not catch it). An error nobody was told about still goes up. `useResourceExport` itself does not change: whoever calls `exportData` still has to catch it.
- Frontend: the toast of an action that failed (`actionErrorMessage`) no longer shows axios' English text: without a response (network, timeout) it says `nadota.connectionError` («Error de conexión» / «Connection error»), as the export does, instead of «Network Error»; a response without a usable `message` says the caller's translated fallback (`nadota.unexpectedError`) instead of «Request failed with status code 502». The server's `message` and the text of an ordinary `Error` thrown by an action's handler are still shown.

## [2.1.8] - 2026-12-23

### Fixed
- An upload the disk does not store no longer loses the previous file. Laravel's disks answer `false` when a write fails (they only throw with `'throw' => true`), and `File`, `Image`, `MultiImage` and `Signature` (disk mode) did not look: the record kept the path of a file that was never written, the save answered `200` and the file it replaced was deleted. Now the save stops with a `422` on the field, `nadota::files.not_stored` (en «The file could not be saved. Try again.», es «No se pudo guardar el archivo. Intenta otra vez.»), it is rolled back and the failure is reported. A disk that throws (`FilesystemException`) gets the same `422` instead of a `500`.
- Other ways a save could leave a record without its file:
  - `storeAs()` with a name that repeats plus `storedAsUrl()`: the upload that replaced the file was deleted after the commit, because its path was compared with the stored URL.
  - `storeAs()` with the name of a file that already existed (another record's): a save that failed later deleted it. It costs one existence check per `storeAs()` upload.
  - An after-commit callback that fails (a queue that is down): the new file was deleted although the record was saved with it. The answer is still the `500`.
  - A model event that cancels the save (`saving`/`updating` returns `false`): the old file was deleted although the record kept it. The answer does not change.
  - `Signature` in disk mode with a value that cannot be decoded emptied the column with a `200`; it answers `422` with `nadota::files.not_readable`. SVG signatures (`svg()`) always hit this: `image/svg+xml` was not recognized.
  - A `deleteUsing()` callback that throws is reported instead of answering an error for a save that was committed, and the other fields still delete their replaced files.
- **Upgrade note:** a field whose uploads were failing without anyone noticing (e.g. `public()` on an S3 bucket with ACLs disabled) now answers `422` on every upload until its disk or `visibility()` is fixed. A `store()` callback that returns `false` is a refusal; one that returns `null` or a path works as before.

## [2.1.7] - 2026-12-14

### Fixed
- A format the resource allows (`nadota.export.formats` or `$allowedExportFormats`) but has no exporter registered for (`registerExporter()`) answers `422` with `nadota::export.no_exporter` (`:format`; en «No exporter is available for the format 'pdf'.», es «No hay un exportador disponible para el formato 'pdf'.») instead of a `500` from an `InvalidArgumentException`. `ResourceExportService::getExporter()` aborts instead of throwing; nothing else changes.
- The generic `500` of a failed action (`app.debug` off) is `nadota::actions.failed`, shipped in `lang/{en,es}/actions.php` (en «The action could not be completed.», the same text as before; es «No se pudo completar la acción.»), instead of `__('The action could not be completed.')`, which needed the app's JSON translation. **Upgrade note:** `ActionController::FAILURE_MESSAGE` now holds the key (`'nadota::actions.failed'`), not the English text: code that compares a response `message` with the constant compares with the key. A controller bound over `ActionController` that overrides the constant keeps working (`__(static::FAILURE_MESSAGE)`); an app's JSON translation of «The action could not be completed.» is no longer used (override `lang/vendor/nadota/{locale}/actions.php` instead).
- Frontend: without a response from the server (network down, timeout), the caller's `onNetworkError` of `handleApiError` and the toast of a failed export (`exportErrorMessage`) get `nadota.connectionError` («Error de conexión» / «Connection error») instead of axios' fixed English «Network Error». With a response nothing changes.
- Frontend: the errors `useResourceExport().exportData` throws itself are translated: `nadota.exportNotEnabled` («La exportación no está habilitada para este recurso» / «Export is not enabled for this resource»), `nadota.exportResourceNameRequired` («Falta el nombre del recurso» / «Resource name is required») and `nadota.exportFailed` («La exportación falló» / «Export failed», when what failed is not an `Error`). The English texts are the same as before.

## [2.1.6] - 2026-12-14

### Fixed
- The export refusals of `ResourceExportService` are translated in the request locale (`app()->getLocale()`) instead of fixed English; the panel shows them since 2.1.5. Keys `nadota::export.not_enabled` (403), `format_not_allowed` (`:format`, `:allowed`), `no_exportable_columns` and `too_many_records` (`:count`, `:limit`), with the same English texts as before and their Spanish ones (e.g. «Demasiados registros para exportar (5000); el límite es 1000. Acota la búsqueda o los filtros.»). Status codes do not change.
- Frontend: `handleApiError` without a response (network error) passes `nadota.connectionError` to the caller's `onNetworkError` when axios gives no text, instead of the fixed Spanish «Error de conexión». With axios' text (`error.message`) it still passes that one, and the default toast is still `nadota.connectionError`.

### Added
- The package ships its translations in `lang/{en,es}` (loaded with `loadTranslationsFrom(…, 'nadota')`). An application overrides a text in `lang/vendor/nadota/{locale}/export.php`; `php artisan vendor:publish --provider="SchoolAid\Nadota\NadotaServiceProvider" --tag="nadota-lang"` copies the files there. Another locale falls back to the app's `fallback_locale`.

## [2.1.5] - 2026-12-14

### Fixed
- Frontend: a failed export shows the server's `message` for a 4xx (e.g. «Too many records to export…», «Export is not enabled for this resource.») instead of axios' «Request failed with status code 422». The export asks for a `blob`, so the error body is read as JSON (in the same error, before `onExportError`, so the app's error handlers see it too); a 5xx, a body that is not JSON or no response keep the previous text, as CRUD errors do (`getApiErrorMessage`).
- Frontend: the `nadota.errorIn` toast title now names the action: «Error en {action}» / «Error in {action}» (it read just «Error en» / «Error in»).

### Changed
- Frontend: the `catch` of an action run from its dialog (`ShowView`, `IndexView`) and the toast of an index row action without a dialog moved to `utils/apiActionFailure.ts` (`apiActionDialogFailure`, `notifyApiActionRowFailure`), now covered by tests. Same behavior as 2.1.4.

## [2.1.4] - 2026-12-14

### Fixed
- Frontend: when an action fails, the toast shows the server's `message` (`response.data.message`, a non-empty string, trimmed to 300 characters) with any status code: a 500 now reads «The action could not be completed.» (or the app's translation) instead of axios' «Request failed with status code 500», and a 403, a 404 or a 422 without `errors` show their own text. Without a `message` (network error, timeout, a response that is not JSON) the toast keeps the previous text. A 422 with `errors` still marks each field. Unlike CRUD errors, a 5xx text is shown here because the action endpoint only answers a generic message unless `app.debug` is on. Covers `useApiActions`, the detail's actions (`useShowActions`) and the index's bulk actions (`useIndexActions`).
- Frontend: an action run from its dialog (detail or index) or from an index row that fails with anything but a 422 with `errors` now shows a toast; before, the dialog stayed open with no message and the row action failed silently.

## [2.1.3] - 2026-12-12

### Fixed
- Frontend: the HTML that the index of an `Html` or `RichText` field shows in its popover is contained like the detail's and the form's (`HTML_CONTENT_CLASS`: it cannot paint outside its box). SchoolAid's copy had it; the package had lost it on those two.
- Frontend: `IndexActionFormDialog` declares all its imports at the top of its `<script setup generic>`. vue-tsc before 3.4 (SchoolAid's panel) reads an import after code there as an error (TS1232, and every component it imports as not found); the build was never affected.

### Changed
- Frontend: the `vue-router` peer accepts `^4.6.0 || ^5.0.3` and `@vueuse/core` `^13.9.0 || ^14.2.1`: the package uses nothing that changed between those majors, and SchoolAid's panel is on vue-router 4 and VueUse 13.
- Frontend: `@internationalized/date` moves from `dependencies` (pinned `3.12.1`) to `peerDependencies` (`^3.12.1`). Pinned, an app on another patch got a second copy: a `CalendarDate` the app passes to a date filter (`minDate`) was not the package's type, and reka-ui's calendar and the package's filters could get dates from two copies. **Upgrade note:** the app lists `@internationalized/date` itself (MarketAid already does).

## [2.1.2] - 2026-12-14

### Fixed
- `exclude_*` rules on nested keys leave only that key out of the save: a `KeyValue::keyRules()` key (`settings.discount`), `ArrayField::itemRules()` items (`skills.*`) or a dotted attribute (`address.city`). Until now the rule keys with a dot were skipped, so the excluded key was stored with the rest of the parent value, without the rules after the exclusion (a note of the QA B2-bis review). A rule on a `KeyValue` key that has a dot in it (`a.b`) is not excluded by Laravel itself: its other rules apply.
  - On an **update** what the rule excludes keeps what is stored, as an excluded attribute does: an excluded `KeyValue` key keeps its stored value (or stays absent if it was not stored) and the other keys are saved as sent; if any `ArrayField` item is excluded, the stored list is kept as it is, items the rule did not exclude included (a list has no clear place for an excluded item). The panel sends the whole object and the whole list back on every edit, so an editor the rule excludes keeps the stored value instead of erasing it.
  - On a **store** the excluded key or items are not stored; the other keys and items are, re-indexed.
  - A request that only carried excluded keys (`?settings[discount]=99`, `{"settings": {"discount": 99}}`, a list whose every item is excluded) does not touch the field: on an update the stored value stays, on a store the field gets its default or `null`.
  - `afterStore`/`afterUpdate` hooks do not see the excluded key in `$request`; `$request->excludedInputPaths()` says which ones were taken out.
- `KeyValue` and `Password` read their value with `input()` instead of Symfony's `get()`, which does not look at a JSON body: a `NadotaRequest` built with a JSON body (a job, an action or a test calling the services) stored `null` for a `KeyValue` and skipped the `Password`. Through HTTP nothing changes (Laravel copies the JSON into the form bag); with both a form body and a query string, the body now wins, as for every other field.

### Added
- `NadotaRequest::forgetInputPath(array $path, bool $dropEmptiedParents = false)`: takes a nested input out of the query string, the form or JSON body and the uploaded files, keeping the rest of the parent value (and, with `$dropEmptiedParents`, dropping a parent the removal leaves empty). `forgetInput()` uses it.
- `NadotaRequest::excludeInputPaths(array $paths)` and `excludedInputPaths(?string $attribute = null)`: the persist service takes out what an `exclude_*` rule left out of the validated data and remembers it; with an attribute, the paths below it (`[['discount']]` for `settings`). `KeyValue` and `ArrayField` read it to keep what is stored.

### Tests
- `tests/Feature/Http/ExcludeRulesHttpTest.php`: `exclude_*` rules through the real HTTP routes, with the value in the JSON body, the query string and a form body, and on nested keys. The JSON body through HTTP was not covered (a note of the QA B2-bis review). On an update an excluded `KeyValue` key and `ArrayField` items keep what is stored: the panel's round trip, a new value, a request that only carries the excluded key, items excluded one by one (QA B1 of v2.1.2).
- `tests/Unit/Requests/NadotaRequestExcludeInputTest.php`: `excludeInputPaths()` / `excludedInputPaths()`.

## [2.1.1] - 2026-12-10

### Changed
- Frontend: what the MarketAid panel changed in its copy after the package was cut (`f2f31bb9`): `FieldMorphTo` on the index shows the type as an 11 px subtitle under the name, `Meta` (resources pagination) declares the optional `total`, and `frontend/docs/motor.md` documents who made a change in the history (`getActionEventActor`, `process` of system changes).

## [2.1.0] - 2026-12-10

### Added
- `Percentage` field (`type: percentage`, component `FieldPercentage`, configurable at `nadota.fields.percentage.component`): a number stored as the percentage itself (`12.5` for 12.5 %, no division by 100), with `min()` / `max()` (default `0` / `100`, `null` removes the bound), `step()` (default `0.01`) and `decimals()` (default `2`) sent in `props`. It validates `numeric` plus `min:` / `max:` (and `nullable` unless required), sends `value` as a number even when the decimal column reads as a string (`"12.50"` → `12.5`), stores a number or numeric string as a number (`""` → `null`), exports `"12.50%"`, filters like `Number` (`filterableRange()` for a range) and sorts by its column. Additive: nothing changes for apps that do not use it. See [docs/fields/basic-fields.md](docs/fields/basic-fields.md#percentage).
- Frontend package `@schoolaid/nadota-vue` in `frontend/`: the Vue 3 nadota engine and its `resources` screens, moved from the MarketAid panel (where it was decoupled behind `createNadota(config)`), with its own UI components (shadcn-vue copies, `SelectAsync`, `RichTextEditor`) painted with the host app's theme tokens. Installed from GitHub by tag with pnpm (`#<tag>&path:/frontend`); the host aliases `@/modules/nadota` and `@/modules/resources` to it and scans it with Tailwind's `@source`. New optional contract key `uploadImage` for the rich-text editor's image uploads. See [frontend/README.md](frontend/README.md). The PHP package does not change.

## [2.0.0] - 2026-11-29

Closes the open issues of the 2026-11-02 audit ([docs/testing/ISSUES.md](docs/testing/ISSUES.md)): P1, P2 and P3, 171 issues; 195 of the 198 are now closed, 2 partly fixed and 1 open by decision. The suite has no `ISSUE` skip left. The SQL fixes were reproduced and checked on MariaDB 12.3; PostgreSQL was not run.

### Breaking
Response and request contract (what an admin panel reads and sends):
- **Index `meta` and `links` carry plain values.** Laravel's own pagination block is no longer merged on top: every value used to be a two-element array, and `meta.links` / `meta.path` came along. Now `meta` is `{current_page, last_page, per_page, total, from, to}` and `links` is `{first, last, prev, next}` (strings or `null`); on mobile `meta` adds `has_more` / `has_previous` and `links` is sent only with `include_links=1` (HTTP-001).
- `perPage` outside the resource's `allowedPerPage` (or non-positive / non-numeric) falls back to the resource `perPage` (HTTP-002).
- Store / update / restore answer `data` with the primary key, the timestamps and the columns of the fields shown on the detail view, re-read from the database (defaults included); columns no field exposes are no longer sent. `data.id` and `data.<column>` stay where they were (HTTP-013).
- CRUD 500 responses include `error` (the exception message) only with `app.debug`; a failed action answers `"The action could not be completed."` unless `app.debug`. HTTP, validation, authorization and not-found exceptions thrown in hooks or in an action's `handle()` keep their status (HTTP-014, HTTP-006, OPS-015, AUD-022).
- `resolve()` no longer returns the field default for a null column: detail, edit, index and export show the stored value. The default pre-fills the create form and is stored when a create omits the attribute; an explicit `0`, `"0"`, `""` or `false` is kept (FLD-015, HTTP-009).
- `PATCH /{resourceKey}/resource/{id}` validates and writes only the fields the request sends; `PUT` is unchanged (HTTP-010).
- Disabled fields are neither validated nor written, like readonly ones; fields in a section hidden for a form are left out of that form's field list and of its store/update (HTTP-008, FLD-011).
- `displayUsing()` on a non-relation field makes it computed: readonly and absent from the create and edit forms (FLD-030). `Json`/`Code` with `editable(false)` are readonly (FLD-031).
- A disk-mode `Signature` keeps a path sent back only when it is the stored one; any other path is ignored (it used to be stored as is). A replaced or cleared file is deleted only when it lies in the field's `storeOnDisk()` directory (QA B1).
- An attribute an `exclude_if` / `exclude_unless` / `exclude_with` / `exclude` rule leaves out of the validated data is not written, as Laravel's validated data says (QA B2). It is taken out of every request source before the fields fill: the query string, the form or JSON body and the uploaded files, so after validation `$request->query()`, `input()`, `all()` and `file()` no longer return it in `afterStore` / `afterUpdate` hooks either (QA B2-bis: until then a value sent in the query string was still stored, without the rules after the exclusion).
- Toggle and Checkbox store their true/false values (default `1`/`0`) instead of the raw input; `Toggle` now extends `Checkbox` (FLD-010).
- Validation the fields declared and the server did not enforce now applies, so values that used to be saved answer 422: values outside the static options of `Select`, `Radio`, `CheckboxList` and `Status` (opt out with `withoutOptionsValidation()`; options from `optionsFromEndpoint()`, `cascadeFrom()` or `scopedBy()` are not checked) (FLD-023); `Date`/`DateTime` values that are not dates, or outside `min()`/`max()` (FLD-013); `Time` outside `min()`/`max()` (FLD-029); `ArrayField` items (FLD-005); `KeyValue` per-key rules (FLD-017); `DynamicField` with its matched type (FLD-006); `VariableText` `maxLength()` (FLD-022); a morph type a `MorphTo` does not declare (REL-011); action fields (OPS-004, AUD-021); pivot values against `pivotFields()` (attachments Phase 5); `MultiImage` beyond `maxFiles()` counting the stored photos (FLD-016).
- The `rules` sent to the frontend contain only strings: rule objects that can be written as a string (`Rule::in()`, `Rule::unique()`) are sent as that string, closures and other objects are left out (they came out as `{}`). Option fields add `nullable` (unless required) and `in:"…"`; `Date`/`DateTime` add `nullable` and `date`; a `MorphTo` with keyed rules sends an object keyed by column (FLD-025, FLD-023, FLD-013, TRT-018).
- Relation fields without a column (`HasMany`, `BelongsToMany`, `MorphToMany`, …) key their rules and errors by the field key (`courses`), not `""`, so `required()` works (REL-009). `required` in the payload reads the rules too: `rules(['required'])` counts (TRT-008).
- `Html` / `RichText` sanitize the markup on the server while `sanitize` is on (the default): scripts, event handlers and unsafe URLs are removed; `allowedTags()` unwraps the other tags (FLD-012).
- A resource filter that shares a key with an earlier filter is renamed `{key}_2`, `{key}_3`…; a range keeps its free `_from` / `_to` request keys. A client must send what `filterKeys` says, not assume `key` is the column (FLT-001). The `filterKeys` of a filterable field follow its filter (a BelongsTo with its own foreign key, a to-many relation, `MorphTo` as `{type, value}`) (FLT-028).
- Filters of fields hidden from the index but shown on the detail view (every to-many and has-one relation filter by default) are now applied, on the index and on relation listings (FLT-004). A field `showWhen()` / `hideWhen()` hides from the request on both the index and the detail view gives no filter: it is not listed and `?filters[...]` on it is ignored (QA B4). `?filters=<non-array>`, an array sent to a text filter and `?globalSearch[]=` answer 422 (FLT-008, FLT-009, HTTP-004).
- Currency fields generate a `NumberFilter` and Status fields a `SelectFilter` instead of a `LIKE` text filter (FLT-024).
- `MorphOne` and `HasOneThrough` are keyed by their relation name instead of `""` (REL-001).
- `GET /{id}` and `/{id}/permissions` return trashed records of soft-deleting resources instead of 404; edit and update still answer 404 (HTTP-012).
- Field options answer `404` for an unknown field (same body) (OPS-014); options `limit=` (empty) means the default 15 (OPS-011); `/relation/{field}` caps `per_page` at 100 and needs `sort_field` to be a sortable, non-relation field (REL-004, REL-019).
- Action keys are the kebab-cased class name, no longer pluralised: `SendGuardianEmail` is `send-guardian-email` (was `send-guardian-emails`). Override `getKey()` to keep an old key; new `action:<key>` events use the new name (AUD-023).
- `MorphMany` emits `createContext` only with `->canCreate()` and the related resource's `create` ability, like `HasMany`; `MorphToMany` / `MorphedByMany` emit attach / sync / detach URLs only when `attachable()` and the `attach` / `detach` abilities allow (REL-012).
- The default resource title drops the `Resource` suffix: `StudentResource` is "Students", not "Student Resources" (CORE-006).
- `ArrayField::sortable()` now makes the column sortable on the index (off by default); reordering the items moved to `reorderable()` (on by default) (FLD-018).
- `GET /{resourceKey}/resource/lens` (route `resource.lens`) is removed: it pointed to a method that did not exist (CORE-002).

PHP API and configuration:
- `config/nadota.php`: removed `path`, `namespace`, `key_resources_cache` (never read), every `fields.*.type` entry and `fields.text` (CORE-007, AUD-033, AUD-035). The API prefix is read from `nadota.api.prefix` only; the undeclared `nadota.prefix` / `nadota.api_prefix` are ignored (CORE-001).
- Record routes load through `getQuery()` only: `queryIndex()` scopes the listing and no longer protects update. A scope that must protect updates belongs in `getQuery()` (HTTP-011).
- Relation fields default to `applyInIndexQuery = true`: a relation shown on the index is eager loaded (`->applyInIndexQuery(false)` keeps the per-row load) (REL-017). `BelongsTo` sorts the index with an ordering subquery instead of a join, so the related table's columns are no longer in the index query (REL-010).
- Field `__get()` exposes only `fieldData`; reading another protected property throws `InvalidArgumentException` (use the getters) (TRT-021).
- `ResourceManager::registerResource()` merges into the registry and throws when a key is already held by another class; discovery reads each file's `namespace`/`class`, so resources whose namespace does not mirror their path are now registered (AUD-032).
- `MenuItem::__construct()` requires `$label` and `$key`; `MenuItem::order()` takes an `int` (AUD-008). `ActionInterface` declares `isStandalone()` (AUD-026).
- Signatures: `AbstractResourcePersistService::successResponse(Model, NadotaRequest, ResourceInterface)` and `errorResponse(\Throwable)` (HTTP-013, HTTP-014); `filterFields()` of the persist services takes an optional `?Model $model` (TRT-006); `ProcessesFields::buildValidationRules()` takes an optional `$request` (FLD-006); `ValidationTrait::uniqueRules()` is protected (FLD-009).
- `rules()` and `default()` no longer call a string that names a PHP function: `rules()` calls only a Closure without required parameters (a three-parameter closure is a closure rule); `defaultUsing()` still takes any callable (TRT-004). `requiredIf()` / `requiredUnless()` write booleans and null as `true` / `false` / `null` (TRT-007).
- `DynamicSelectFilter::resourceKey('x')` points to `/x/resource/options` (FLT-029).
- Removed (dead or replaced): `Http\Services\Handlers\RelationHandler` (REL-018) and `DefaultValueHandler` (HTTP-009); `File::generateFilename()`, `deleteOldFile()`, `getFileSize()`, `getFileMimeType()` (FLD-028); `ResourceManager::getModelByResource()` (CORE-005); `ResourcePagination::$page`, `getPage()`, `setPage()`, `getPagination()`, `setPagination()`, `ResourceRelatable::$with`, `FilterableTrait::$filterableType` (TRT-019); `Exists::applyFilter()` (FLT-007); `DynamicSelectFilter::resolveFilterColumn()` (FLT-018); `IndexRequestDTO::getFilters()` (FLT-004); `MorphToFilter`'s `$resourceKey` parameter and `resourceKey()` (FLT-023); `AbstractExporter::chunkSize()` / `getChunkSize()` (use `nadota.export.chunk_size`) (AUD-014); `Image::isValidImage()`, the no-op `Signature::getRules()` (FLD-031); `ResourceServiceProvider::registerPublishing()` (moved to `NadotaServiceProvider`) (AUD-034); the `Resource::label()` branch of the morph type labels (REL-020).

### Added
- Actions with the record: `GET …/actions` and `GET …/actions/{key}/fields` accept `resources[]` (the ids the action will run on). The records are loaded through `getQuery()`, need `view`, and reach the action before `fields()` through `selectedModel()` / `selectedModels()`, so a field can default to the record's state: `Toggle::make('MCP access', 'mcp_enabled')->default((bool) $this->selectedModel()?->mcp_enabled)`. Without `resources[]` nothing changes. See `docs/guides/actions.md` (MarketAid D5).
- `nadota.export.max_rows` / `$maxExportRows`: an export row cap (422 above it), reported as `maxRows` in the export config (AUD-019).
- `MenuSection::collapsible()` / `defaultCollapsed()`: sections emit `collapsible` and `defaultCollapsed` (AUD-006).
- `props.relationType` on `BelongsTo` (`belongsTo`) and `MorphTo` (`morphTo`), so every relation field carries it; `type` and `component` are unchanged for every field (CORE-008).
- `ValidatesOptionsTrait` (`withoutOptionsValidation()`), `SanitizesHtmlTrait`, `ValidationTrait::getValidationKey()`, `MorphTo::getMorphTypeValues()`, `MorphTo::morphColumnsOf()`, `MorphTo::morphTypeLabel()`, `getNestedRules()` on `ArrayField` / `KeyValue` / `DynamicField`, `normalizeInput()` on `KeyValue`, `CheckboxList`, `DateTime`, `Html` and `ArrayField`.
- `Filter::withKey()` / `withRangeKeys()`, `FilterCriteria::filtersFor()` / `uniqueKeys()` / `requestValues()` / `normalize()`, `CountFilter`, `SelectFilter::matchJsonArray()`, `Helpers\Like`, `OptionsColumnGuard::searchFallback()`.
- `Helpers::sortDirection()`, `Helpers::pageSize()`, `ResourcePagination::resolvePerPage()`, the traits `HandlesServiceExceptions` and `SerializesSavedRecord`.
- `VisibilityTrait::passesVisibilityConditions()` and `isShowOnExport()`, `ManagesFieldVisibility::flattenFieldsVisibleForAny()`, `normalizeInput()` on the option fields (`ValidatesOptionsTrait`) (QA B3, B4, B5).
- `ManagesFieldVisibility::flattenFieldsVisibleFor()`, `NadotaRequest::findResource()`, `NadotaRequest::forgetInput()` (QA B2-bis), `applyInIndexQuery(bool)` / `applyInShowQuery(bool)`, `ArrayField::reorderable()` (`props.reorderable`), `MorphMany::canCreate()`, `getPivotFields()` on `BelongsToMany` / `MorphToMany`.
- Every field component, `fields.file.max_size` and `fields.image.max_size` are declared in the config (CORE-007); the `nadota-provider` stub ships in `stubs/`, and `--provider="SchoolAid\Nadota\NadotaServiceProvider" --tag=nadota-config|nadota-provider` publishes (AUD-034).

### Changed
- The store and update services call `Field::fill()` for every writable field (one visibility and writability check, with the request and the record); the base `fill()` passes values through `resolveForStore()` / `resolveForUpdate()` (FLD-001, FLD-004, FLD-007, TRT-006).
- Menu entries are appended, never keyed: resources sharing a title, several custom `MenuSection`s and a custom item keyed like a resource title all appear. Grouping under a resource's title no longer depends on the registration order; a configured section never absorbs a resource; a blank section key means top level. `MenuItemResource` serializes children; the menu honours `canSee()` at every depth, and `configureMenuSections()` drops the definitions it cached (AUD-001…005, AUD-007, AUD-009, AUD-011). `excludeResources()` also applies after boot (AUD-036).
- Filters: `null`, `''` and `[]` mean "no filter" and `0` is a value in every filter; an array sent to a single-value filter means "any of"; index search and text filters take `%` and `_` literally (FLT-006, FLT-016, FLT-019, FLT-020, HTTP-004). `props.applyToQuery` of `DynamicSelectFilter` reports the setting as is (FLT-018).
- Search: a field's `searchable()` is a frontend hint; `searchableGlobally()` and `searchWeight()` are deprecated (TRT-012). With nothing searchable the index search is off and the options endpoints fall back to the usual label columns the table has (TRT-013).
- Exports select and eager-load the exported fields (a field hidden from the index by its flag but `exportable()` has its value; `exportable()` never brings in a field `showWhen()` / `hideWhen()`, a request-aware `showOnIndex` callback or a hidden section keeps from the request, QA B3), page by the primary key after the user's sort, load to-many relations once per chunk, and read `export.enabled` (403 when off), `sync_limit` and `chunk_size` (OPS-018, AUD-015, AUD-019, AUD-020, OPS-019, AUD-014).
- Action runs are not logged when `action_events.enabled` is false (AUD-024).

### Fixed
- Fields: disk-mode `Signature` writes the file and stores its path, `clear` empties it, files are deleted after the commit (FLD-001); Signature base64 detection, `jpeg()` / `webp()` quality and its URL cache (FLD-027); `ArrayField` casts, de-duplicates and drops empty items (FLD-004); `DynamicField` stores through and resolves each model with its own matched field (FLD-007, FLD-008); `Toggle` stores `"false"` as false (FLD-010); `Select::multiple()` takes the multipart `'[]'` of an empty selection (it becomes `[]`, `null` when nullable) and stores a list matching the column's cast (FLD-032, MarketAid Select-3); `DateTime` date-only formats store midnight, impossible dates are rejected and ISO offsets are converted to the app timezone (FLD-021); `File` with `storedAsUrl()` deletes replaced files (FLD-028); `resolve()` overrides honour `displayUsing()` (TRT-005, FLD-014); `Image::disablePreviewOnIndex()` works (FLD-024); `CheckboxList` / `ArrayField` accept closure rules (FLD-009); `VariableText` variables end at a word boundary and a non-string is a 422 (FLD-022); `Status::map()` docs (FLD-033); `toBeFieldType` works (FLD-026).
- `BelongsTo` adds its `exists` rule after the field's own rules, with the related key name instead of `id`: an empty required value reports only "required" (MarketAid BelongsTo-5).
- `MorphTo`: a request without its type and id keeps the association, readonly / disabled are honoured (REL-002); it resolves, sorts, exports and stores through the relation's real morph columns (REL-016); it stores the morph-map alias, and the morph filters and `createContext` use it (REL-015, FLT-014); an unknown type is a 422 (REL-011); keyed and context rules apply (TRT-018); its export label comes from the target resource (REL-007).
- Valid SQL on MySQL / PostgreSQL: computed fields no longer select a non-column (TRT-001); a constrained `Count` / `Exists` no longer breaks `withCount()` / `withExists()` (TRT-002); through relations no longer select the intermediate key from the far table (REL-006); sorting by a `BelongsTo` keeps `Count` / `Exists` columns (REL-010); `RelationFilter` / `DynamicSelectFilter` qualify the key inside `whereHas()` (FLT-025); `Count->filterable()` uses `has()` (FLT-011).
- Filters: date ranges include the whole "to" day (FLT-003); nested `filters[key][from|to]` is read (FLT-002) and relation listings normalise ranges (FLT-010); time filters use `whereTime` (FLT-012); `CheckboxList` filters match inside the JSON list (FLT-013); `ExistsFilter` ignores unknown values and ships Sí / No options (FLT-007, FLT-022); `DynamicSelectFilter` static labels (FLT-005), a `"0"` default (FLT-017), Radio / CheckboxList option orientation (FLT-027), the MorphOne filter key (FLT-026) and a working options endpoint for a resource-level `DynamicSelectFilter` (FLT-029).
- HTTP robustness (422 or a default instead of 500): an invalid `sortDirection` (HTTP-003); string ids on `permissions` and action events (CORE-003, OPS-017); negative or empty `limit` / `per_page` on options, attachable, action events and `/relation/{field}` (OPS-011, REL-019); an invalid `orderDirection` on options (OPS-013); attaching to a non-to-many field (OPS-002); scalar `resources` / `columns` (OPS-016). Options `meta.limit` is the applied value (OPS-012); `/relation/{field}` honours the field's `orderBy()` direction and qualifies the sort column (REL-003, REL-004); any `\Throwable` in a hook rolls the transaction back (HTTP-006).
- A `defaultSort` on a field hidden from the index is applied (TRT-015); `ApplySortingPipe` delegates to every field's `applySorting()` (TRT-009); the attachable field list is built once per request (HTTP-016).
- Relations: HasMany reports `relationType` (REL-021); `withoutId()` works on every to-many relation (REL-013); `MorphedByMany` items carry `morphType` (REL-014); relations shown on the index are loaded once, not per row (REL-017).
- Visibility: the sections layout, `/fields`, `/config` and the export evaluate visibility with the request (TRT-003, AUD-016); update evaluates record-dependent visibility with the record (TRT-006); a hidden or empty section no longer splits the loose fields around it (TRT-016); `canSee()` returning null hides instead of throwing (TRT-014); `dependsOn()` serializes `fields` as a list and keeps `cascadeFrom` (TRT-010, TRT-011).
- Exports: hidden `exportable()` fields, the `Content-Disposition` filename (escaped, with `filename*` for non-ASCII names), falsy labels, and HasManyThrough, HasOneThrough, MorphOne and MorphedByMany labels (OPS-018, OPS-020, AUD-018, AUD-020, REL-008); a column set with no exportable field is a 422 (OPS-027).
- Attachments: MorphToMany / MorphedByMany apply `attachableQuery()` and reject ids outside their candidates (TRT-023, OPS-005).
- Actions: field rules validated before `handle()` (OPS-004, AUD-021); ids that match no record answer `"The selected resources were not found."` (OPS-027); `Action::make()` forwards its arguments (AUD-027); `ActionEventResource` search, soft deletes and eager loads take effect (AUD-029).
- Boot no longer crashes when `path_resources` is missing or absolute (AUD-031); PHP 8.4 implicitly nullable parameters are explicit across `src/` (CORE-010, TRT-020, AUD-008).
- Review of the branch (QA B1–B7): a disk `Signature` no longer stores a path the client chose nor deletes a file outside its directory (B1); `exclude_*` rules keep the attribute out of the save (B2), also when it comes in the query string or as an upload (B2-bis, second review, `2fee046`); `exportable()` honours `showWhen()` / `hideWhen()` (B3); filters of fields hidden from the user are neither listed nor applied (B4); an unchanged edit of a `[0 => …, 1 => …]` option field over a boolean column no longer answers 422 (B5); a `MorphTo` reads back a morph-map alias that differs from its own alias (B6); `DateTime` display formats are parsed strictly before validation too, so store/update keep midnight and reject 31/02 (B7, FLD-021).
- MCP: the exact Status filter follows the `SelectFilter` a Status now gets (FLT-024).
- Docs match the code: routes, responses, filtering, fields, relation fields, menu, configuration, actions, exports, attachments, lifecycle hooks, soft deletes and internals; `docs/audit/*` re-checked against the current code (HTTP-015, OPS-023, REL-014, FLT-021, AUD-010, AUD-037, CORE-009). The public `/options` endpoint is documented as reachable by guests (OPS-026).

## [1.7.1] - 2026-11-26

### Fixed
- `BelongsToMany`: the ids attach, sync and the form send are checked against the links as stored, without the related model's global scopes. A record linked before a scope hid it (another tenant's, say), when a client sends it back, counted as a new id that is not an option: the save failed with 422 and `sync` refused the list. `attach` counts it as attached too, instead of writing a second pivot row. An id that is not linked is still checked as before.
- `BelongsToMany`: a link the related model's global scopes hide is never removed by a user who can't see it. The stock edit form loads the relation through the scopes, so it never sent such a link back, and saving the record (or a `sync` without it) detached it silently. The form save and `sync` keep those links untouched, and `detach` removes only the links it finds through the scopes.

### Added
- `BelongsToMany::rejectIdsUsing(?Closure)`: an application that checks these ids with its own rules can replace the check (it receives the field, request, model, ids and a closure that runs the default check); `null` restores it. A callback must fall back to `$default()` whenever its own check did not run on the ids: returning `[]` accepts anything, ids that do not exist included.

## [1.6.1] - 2026-11-18

### Fixed
- `/data` (compact) returns the requested index columns again: `?fields=id,name` returned only `id`, because the allow-list kept the fields the index query does *not* apply (multi-record relations) instead of the ones it does. 1.6.0 dropped the fallback to every column, so the endpoint answered only keys. The allow-list is now the key plus the columns the index selects for its visible fields; a field hidden from the index is not selectable (HTTP-005).

## [1.6.0] - 2026-11-17

### Security
Data isolation and authorization gaps from the P0 list of [docs/testing/ISSUES.md](docs/testing/ISSUES.md). `Resource::getQuery()` — where apps scope rows by tenant or owner — now applies on every route that loads records, not only the main CRUD:
- `/data` (compact) builds on `getQuery()` + `queryIndex()` like the index, and returns only the key when no requested column is valid; it used to return every column of every row (CORE-004).
- `/relation/{field}` loads the parent through `getQuery()`, requires the `view` ability on it and only serves a relation field the detail or edit view shows (REL-005).
- Actions load their targets with `getQuery()->whereKey()`: hidden ids behave as unknown ids, and models whose key is not `id` are found (OPS-010, AUD-025).
- Field options (plain, paginated, MorphTo), the attachable lists and the ids `attach`/`sync` accept start from the related resource's `getQuery()` (OPS-008).
- Options `filters[...]` and `orderBy` are limited to the resource's `getAllowedOptionsFilters()` when declared and, by default, to the table's columns minus the model's `$hidden` attributes; `filters[password][operator]=like` was an oracle on the hash (OPS-007).
- A pivot payload can no longer set the pivot's parent or related key, morph type or timestamps: `{"pivot": {"student_id": 2}}` wrote the row for another parent past the check made for this one. `sync` now filters the payload too (OPS-003).
- `/export` requires the `export` ability that `/export/config` reports (OPS-022, AUD-013), and cells a spreadsheet would run as a formula are neutralised in XLSX and CSV (OPS-021, AUD-017).
- `DELETE`, restore and force delete answer `403` when `$canDelete` / `$canRestore` / `$canForceDelete` (or the `can*()` methods) say no; only the permissions block honoured them (HTTP-007).
- The package config is merged in `register()`: an app that did not publish `config/nadota.php` got the API routes with no middleware at all (AUD-030).

### Changed
- **Default middleware is `['api', 'auth']`** (was `['api']`), so guests are refused even when the config is not published (AUD-012). Apps that publish `config/nadota.php` keep their own stack. **Upgrade note:** an app relying on the default must publish the config if it needs another guard (e.g. `auth:sanctum`).
- **A policy without `viewOptions()` decides the options endpoints by `viewAny`** (OPS-009). It used to allow them. **Upgrade note:** a role that may pick records in a select without listing them needs a `viewOptions()` method on that policy.
- **The built-in `ActionEventResource` is read-only and closed without a policy** (AUD-028): it answers only `viewAny`, `view`, `viewOptions` and `export`, and only when the app registers a policy for `SchoolAid\Nadota\Models\ActionEvent`. The per-record `/{id}/action-events` endpoints are unchanged.
- Field options stay authorized against the resource that owns the field, now documented in `docs/guides/authorization.md` (OPS-024).

## [1.5.2] - 2026-11-17

### Added
- Test suite normalised and audited (tests and docs only, no change under `src/`): 2853 passing tests over every field, relation, filter, trait, action and route, including real HTTP requests through `tests/Concerns/InteractsWithNadotaApi.php` and the `tests/Fixtures/` school domain. 198 bugs and contradictions are documented in [docs/testing/ISSUES.md](docs/testing/ISSUES.md) with root causes and a fix order. Each open issue has a skipped regression test named `ISSUE <ID>`: un-skip it in the commit that fixes the issue. Functional audits of the menu, exports, actions and configuration are in [docs/audit/](docs/audit/).

### Security
- PhpSpreadsheet now requires a release past seven advisories (XXE and denial of service in its readers, and an SSRF in external image loading): the constraint goes from `^1.30|^2.0|^3.0` to `^1.30.7|~2.1.19|^2.4.8|^3.10.8`. It keeps the same major lines but drops 2.0, 2.2, 2.3 and 3.3–3.10.7, whose releases are all affected. **Upgrade note:** an app locked to one of those versions must update PhpSpreadsheet together with Nadota (`composer update schoolaid/nadota phpoffice/phpspreadsheet`). The development lock moves from 3.10.5 to 3.10.9.

## [1.5.1] - 2026-11-15

### Fixed
- `Time` validated `date_format:H:i,H:i:s`, and Laravel's `after`/`before` read the other field with only the first format: an app rule like `after:start_time` failed whenever a time came with seconds (`08:00:00`, what the form sends back untouched), so every edit failed. `Time::normalizeInput()` now turns `H:i` into `H:i:s` before validation and the rule is `date_format:H:i:s`. A field that declares its own `date_format` is left alone.

## [1.5.0] - 2026-11-15

### Added
- Failed action runs are recorded. When an action's `handle()` throws, `ActionExecutionService` logs one `action:<key>` event per model with status `failed` and the exception message, then rethrows, so the endpoint still answers `500 { "type": "danger", ... }`. In `executeBatched()` the batches that ran before the failure stay `finished` and the remaining batches are not run. Previously a failing action left no trace in `action_events`.
- A standalone action run with no models selected logs one event against the resource's model class, with a null `model_id`. It used to log nothing. `ActionEventService::logAction()` accepts a `null` model for this, plus `status` and `exception` metadata keys.
- Attachment hooks on `Resource`: `beforeAttach` / `afterAttach`, `beforeDetach` / `afterDetach` and `beforeSync` / `afterSync`, each receiving the parent model, the relation field, the IDs (or the sync changes) and the request. They run in one transaction with the write: a `before*` hook can veto the operation (a `ValidationException` becomes a 422) and an exception from an `after*` hook rolls it back. The action event is logged after the commit. See [docs/guides/lifecycle-hooks.md](docs/guides/lifecycle-hooks.md#attachment-hooks).
- `Field::validationMessages(array $messages)` sets custom validation messages for store and update. A key that is a rule name applies to the field's attribute; a key containing a dot is used as the full validator key. Messages pass through `__()`, so translation keys and JSON translation strings work, and placeholders like `:attribute` are replaced.

### Security
- `File` and `Image` uploads are validated on the server again. Since 3228915 both `getRules()` bodies were commented out, so `accept()`, `maxSize()` and `maxImageDimensions()` only reached the frontend: any file of any type and size was stored — including a `.php` on a field that accepted only `pdf`. `File` now emits `file`, `max:<KB>` and a type rule; `Image` adds `image` and `dimensions:`. `MultiImage` is unchanged (it validates each item through its nested rules). **Behavior change:** clients that send anything other than an uploaded file or `null`/`''` for a file field (e.g. the stored path on edit) now get a 422.

### Fixed
- `KeyValue::fill()` runs on store and update (`KeyValue` implements `FillableFieldInterface`). The persist service assigned the input as is: an emptied form (`'{}'`, `'[]'`) was stored as the string `"{}"` in an `array` column, JSON text was encoded twice, readonly and hidden keys could be overwritten and keys outside the schema were kept. A nullable KeyValue now stores an empty value as null.
- `Time` validates the value (`date_format:H:i,H:i:s`, added last like `URL`/`Email`; `nullable` when not required). Without a rule, a value that is not a time reached the database and failed there (a 500 on a `TIME` column).
- `Email` gets the same rule order as `URL`: `email` goes after the field's rules (an empty required email fails only on `required`), a non-required email gets `nullable` so it can be cleared, and no `email` is added when the field declares one (`email:rfc,dns`). Both use `Traits\AppendsFormatRuleTrait`.
- `RichText`: an emptied editor still sends markup (`<p></p>`, `<p><br></p>`, only spaces), which passed `required` and stored an empty body. HTML with no text and no media (`img`, `video`, `iframe`, `hr`, `table`…) is now null before validation (`normalizeInput()`).
- `Toggle` sends no `trueLabel`/`falseLabel` unless they are set. The defaults were `'On'`/`'Off'`, in English, and frontends that show the field's labels used them over their own translated yes/no.
- The create form (`GET /resource/create`) carried no `action`, so its fields were serialized without the store context: `creationRules()` (e.g. a password required only on create) reached neither `required` nor `rules`, and the form learned about them from the 422 after submitting. `ResourceCreateService` now serializes in the `create` context unless the request sets an `action`.
- `Code` over an attribute the model casts to JSON stored the form's text encoded twice (the cast encoded the text again, and the model read back a string). It now decodes the text before validation, like `Json`: empty is null and text that is not JSON fails with `validation.json`. Plain code in a text column is untouched. `normalizeInput()` receives the model as a second argument (the new one on store), so a field can decide by its cast; the cast check moved to `Traits\CastsJsonAttributeTrait`, used by `Json` and `Code`.
- A required `File`/`Image` no longer has to be uploaded again on every edit. With the upload rules, the edit form failed either way: the saved value sent back failed `file`, and nothing failed `required`. On update a required file now takes an empty value and keeps the stored one (`fill()` already did); only a new upload replaces it, and `clear` still cannot empty it. `File::isClearable()` reads the declared rules and is sent as `props.clearable`, so the form knows when to offer removing the stored file. **Frontends must send an empty value, not the saved one, for a file that was not replaced.**
- An action event with an uploaded file in the request was not stored: encoding `fields` to JSON failed ("Type is not supported") and only an error was logged, so creates and updates that uploaded a file left no history. The file is recorded as `{file: <original name>, size: <bytes>}`.
- `URL` validation: `url` goes after the field's own rules, so an empty required URL fails only on `required` (Laravel skips the rules after a failed `required`; with `url` first the form also said it was not a valid URL). A URL that is not required gets `nullable`: before, `url` rejected the empty value and the field could not be cleared. No `url` is added when the field already declares one (`url:http,https`). `getRulesFor()` keeps `url` last after the context rules too.
- `CustomComponent` runs its `withData()` callback once per serialization. The same result goes out as `value`, `props.data` and `props.componentData`, and each one ran the callback again, so a callback that queries (a repository, a resource collection) ran three times per detail view. The three keys are still sent. Outside a serialization (`resolveForExport()`, a direct `resolve()`) the callback runs on every call, as before. Fields can hook `evaluateDataCallback()`.
- `CustomComponent::component()` also updates the top-level `component`; it only changed `props.componentPath`, so the two disagreed.
- Accepted extensions are passed to `mimes:` as-is. The old (commented-out) conversion turned `docx`, `xlsx`, `xls` and `txt` into MIME subtypes that `mimes:` never matches, which would have rejected those files. A list that mixes extensions and MIME types becomes one `mimetypes:` rule, because `mimes` and `mimetypes` together would require a file to pass both.
- `Image` reports type `image` and component `FieldImage` (or `nadota.fields.image.component`), as documented. Its constructor passed both to `File::__construct()`, which takes only `(name, attribute)`, so PHP dropped them and every `Image` reported `file` / `FieldFile`. **Behavior change:** frontends that pick the component by type now render `Image` fields with their `FieldImage` components instead of `FieldFile`; the SchoolAid frontend needs the matching `show/FieldImage.vue` fix (preview `src` was bound to the `thumbnails` array/object).
- `limit()` and `orderBy()` on `HasMany`, `BelongsToMany`, `HasManyThrough`, `MorphMany`, `MorphToMany` and `MorphedByMany` apply again to inline (non-paginated) rendering. Since 4acdfd4 `resolve()` read the eager-loaded relation and the eager-load constraint applied neither, so every related row came back in database order. Both now apply to the eager load (per parent) and to a lazy load; a relation loaded elsewhere without them is trimmed to the limit. `hasMore` loads one extra row and is `true` only when more rows exist than the limit (it used to be `true` when exactly `limit` rows existed), and `HasMany` with a related resource now includes it. An unqualified `orderBy()` column is qualified with the related table, so `created_at` no longer collides with pivot timestamps.
- Non-required `File`/`Image` fields get `nullable`, so an edit that leaves the file untouched (the form sends `null`) passes validation and keeps the stored file.
- A store or update that rolled back lost the record's file. `File::fill()` deleted the old file before the model was saved, so when the save then failed (a hook throwing, a database error) the record still pointed at a file that was gone, and the new upload stayed on disk as an orphan. The old file is now deleted only after the transaction commits, and on rollback the files stored by `File`, `Image` and `MultiImage` are deleted instead. A file stored over the old path (e.g. a fixed `storeAs()` name) is never deleted. Files written by a custom `store()` callback are not tracked for rollback. Both steps go through `commitPendingFiles()` / `discardPendingFiles()` on the field, which `DynamicField` forwards.
- Relation options are labeled with the field's `displayAttribute` even when the related resource has no field for that column. The options query selected only the related resource's field columns plus the key, so `->displayAttribute('name')` on a resource without a `name` field labeled every option with its primary key. The column is now added to the select on all three options code paths (strategy pipeline, paginated endpoint, morph options). An accessor (`getXAttribute()` or an `Attribute` cast) is not a column and is not added.
- `Input` (and any field built directly on `Field`) falls back to component `FieldText`, and `BelongsTo` to `FieldBelongsTo`, when `nadota.fields.input.component` / `nadota.fields.belongsTo.component` is missing from the published config. Both fell back to `field`, a component no frontend registers.
- The other relation fields fell back to old kebab-case component names (`field-has-many`, `field-morph-to`, …) when their config entry was missing. They now fall back to the names the config ships (`FieldHasMany`, `FieldMorphTo`, …); `HasOneThrough`, which has no config entry, falls back to `FieldHasOneThrough`.
- Attachment action events: a `sync` stored `changes.detached` as a JSON object (`{"1": 2}`) whenever an item other than the first was detached, because Laravel's `sync()` keeps `array_diff()` keys. All three lists are re-indexed before they are logged and returned, so the sync response's `detached` is a JSON list too.
- Attachment action events: a `BelongsToMany`/`MorphToMany` `detach` recorded every requested ID in `changes.detached`, including IDs that were never attached. It now records only the IDs that were attached, as `HasMany`/`MorphMany` already did.
- The attachment services no longer fail when called with a request that has no resource set. `trackAttachmentAction()` guarded against `getResource()` returning `null`, but it never does: it resolves the resource from the route and aborts with a 404. The 404 escaped after the attach had already been written; the call now runs inside the `try`, so the attach succeeds and nothing is logged.
- `nadota.action_events.track_fields`, `track_original` and `track_changes` take effect. They were in the config and the docs but nothing read them, so every payload was always recorded. A disabled column is stored empty (`fields` as `[]`, `original` and `changes` as `null`). Defaults stay `true`, so nothing changes unless an app had set one to `false`.
- Attaching to or detaching from a `MorphMany` field threw `Undefined constant FieldType::MORPH_TO_MANY` (500): `AttachmentController::getServiceForField()` referenced an enum case that does not exist.
- A `HasMany` field declared over a `morphMany` relation (host apps do this with `attachments`) offered every row of the related table and attach wrote only the id, leaving the row of another model pointing at a record of its own type. Such fields now have no attach/detach (no URLs, `422`).
- Building a create form crashed when a HasMany/BelongsToMany attach check fell back to a policy `update($user, Model $model)` with no record: without a record `canAttach`/`canDetach` are now `false`.
- A `File`/`Image` could not be removed once stored. Submitting the literal `clear` (`File::CLEAR_VALUE`, the same value `Signature` takes) nulls the attribute and deletes the file once the save commits — through `deleteUsing()` when defined; a rolled-back save keeps it. Ignored on a required field (it fails the upload rules, `422`); on any other field the upload rules (`file`, `mimes:`…) skip that value (`File::normalizeInput()`, run before validation). Empty, missing or the resolved value sent back keep the file.
- `Json` saved from the form was stored encoded twice: the form sends the JSON as text, the persist service assigned that text as is (`Json::fill()` was never called), and an `array` cast encoded it again, so the model read back a string (`$model->settings['x']` failed) while `resolve()` hid it in the panel by decoding once more. Rules also saw the text, not the structure, and text that was not JSON was saved over the previous value. Now the field decodes the text before validation (`Json::normalizeInput()`, run by the new `AbstractResourcePersistService::normalizeFieldInputs()` for any field that defines it), rejects text that is not JSON with `validation.json`, and stores the decoded value once (JSON text for a column without a JSON cast). Rows already encoded twice are repaired the next time they are saved from the form.

- `BelongsToMany` only takes ids that are options of the field or already attached — in the form (`afterSave()`), `attach` and `sync`. An id that did not exist ended in a 500 (foreign key violation; the attach response carried the SQL), and one the related resource's `optionsQuery()` (or the field's `attachableQuery()`) leaves out was attached anyway. Now the form answers `422` on the field's key and nothing is saved (the check runs inside the persist transaction), and attach/sync answer `422` with `rejected: [ids]` (the ids as they were sent, the same type as `attached`; the `HasMany`/`MorphMany` attach too). A record that stopped being an option can stay attached. `BelongsToMany::candidatesQuery()` / `rejectedIds()` expose the check.
- The edit form of a `BelongsToMany` with `limit()` or `paginated()` got a cut list (or an empty one) and saving it detached everything left out, since `afterSave()` syncs what the form sends back. With `action=update` the field now always resolves every related record (keeping `orderBy()` and the pivot columns); the detail view keeps the limit.
- `BelongsToMany` sends `urls.attachable` when it can attach, so the frontend's attach dialog lists only records not attached yet (without it, it fell back to `urls.options`). The attachable list now applies the field's `attachableQuery()` too.
- Options with `?resourceId=` did not exclude the records already attached when the pivot table has its own `id` column: `getAttachedIds()` plucked an unqualified `id`, the query failed as ambiguous and the error was swallowed. The column is now qualified with the related table.

### Changed
- **Behavior change — one-to-many attach/detach (`HasMany`, `MorphMany`) is now opt-in and stricter** (`AttachesOwnedChildren`, `OwnedChildrenAttachmentService`). Attaching writes the child's owner columns, so it used to let any user with `update` on the parent pull children out of any other record (e.g. a batch taking another batch's orders), and detaching a child with a `NOT NULL` foreign key was a 500. Now:
  - off by default: call `->attachable()` on the field; without it no `attachable`/`attach`/`detach` URLs are sent and the endpoints answer `422 Field is not attachable`;
  - attach only adopts children without an owner; `->reassignable()` (implies `attachable()`) lets it take children of other records;
  - the attachable list and attach share the same candidates (`optionsQuery()` of the related resource, `attachableQuery()` of the field): an id outside them rejects the whole request with `422` and `rejected: [ids]`, nothing is written;
  - detach is not offered (`canDetach: false`, no URL) and is refused with `422` when the foreign key or morph type is `NOT NULL`;
  - children are saved one by one through the model (events and observers run) inside a transaction; detach used to be a mass `update`.

  Host apps: add `->attachable()` (or `->reassignable()`) to the HasMany/MorphMany fields that must keep the Add/Detach buttons.
- `MorphMany` sends `canAttach`/`canDetach` and only sends the `attachable`/`attach`/`detach` URLs when the field is attachable and the policy allows it; it used to send them always, without checking the `attach`/`detach` abilities.
- **Behavior change:** the default `limit` of those six relation fields is now `null` (render every related row) instead of `10`. The default was never enforced, so apps already saw every row; keeping `10` would have silently cut every relation that relied on it. Set `->limit(n)` explicitly to cap a relation.
- The 105 tests that had been failing since the field refactors of late 2025 now pass. They called APIs that had since been renamed or removed (`relatedModel()` → `model()`, `relationAttribute()` → `displayAttribute()`, `maxDimensions()` → `maxImageDimensions()`, `field-x` → `FieldX` component names, string `type`). Tests covering removed behavior (`HasMany::collapsible()`, HasOne options and validation) were deleted. The 16 tests that expose real bugs are marked `skip('BUG: …')` instead of being bent to match the current behavior.
- `storage/framework/testing/` is no longer tracked; test runs wrote upload fixtures there.
- `tests/ServiceIntegration/AttachmentEventIntegrationTest.php` covers the attach/detach/sync action events on `BelongsToMany`, `MorphToMany` and `HasMany`, closing the last item of the attachment-events roadmap.

### Removed
- The `nadota.track_actions` and `nadota.action_events.table` config keys. Nothing read either: tracking is switched by `action_events.enabled` (same `NADOTA_TRACK_ACTIONS` env var), and the model and migrations always use the `action_events` table. Published configs that still contain them are unaffected.

## [1.4.1] - 2026-11-09

### Added
- `nadota.mcp.translation_prefixes`: groups the MCP tools try before the bare key when a resource title, field label or option label is a translation key the frontend resolves (SchoolAid keeps its panel keys under `global.`). Until now the agent got the raw key (`studentResource.fields.firstName`). The translation goes through the new `Mcp\Labels`, which also never hands a whole translation group over as a label. Default `[]`: nothing changes.

## [1.4.0] - 2026-11-09

### Added
- **MCP read tools** (`SchoolAid\Nadota\Mcp`, requires `laravel/mcp` ^0.5.9, now in `suggest`): `list-admin-resources`, `describe-admin-resource`, `query-admin-resource` and `get-admin-record`, ported from MarketAid's admin MCP server so every app that consumes Nadota shares one implementation. They read through Nadota's index pipes and show service, project records to `field => value` (raw `{amount, currency}` money, `{value, label}` enums, `{id, label}` to-one relations, ISO dates, text cut to 1,000 characters) and fail closed at four levels: the allowlist in the new `nadota.mcp.resources` config (empty by default), the `ExposureRule`s (`RequiresExplicitPolicy` always: a policy with `viewAny` and `view`; the app adds its own in `nadota.mcp.rules`), the Gate, and the field types (blobs, credentials, panel components and to-many relations are blocked in code, as is any attribute named like a secret: `password`, `api_key`, `two_factor_secret`… plus `nadota.mcp.forbidden_attributes`). A `Status` with options filters exactly, a BelongsTo filter compares the foreign key, ties break by primary key, and unknown filters or sort fields are an error instead of being ignored. `get-admin-record` eager loads only the relations of the fields that leave, not every detail relation nor `getWithOnShow()`, so a record does not load children or related data the projection drops. `ResourceListValidator` is the guard an app runs from one test. Extension points: `ResourceList` and `CurrencyResolver` bindings, `QueryAdminResourceTool::extraSchema()/extraRules()/beforeQuery()`, `GetAdminRecordTool::usesStringIds()`, and `nadota.mcp.descriptions`. Nothing changes for apps that do not register the tools. See [docs/guides/mcp.md](docs/guides/mcp.md).

  **Config:** apps that published `config/nadota.php` must add the `mcp` key to use the tools (Laravel merges only top-level keys).
- The dev environment runs on Laravel 12 (`orchestra/testbench` ^9|^10, `laravel/mcp` in `require-dev`). The runtime requirements are unchanged (`laravel/framework` ^11|^12).

## [1.3.0] - 2026-11-01

### Security
- Relation changes now fall back to the parent's `update` ability when the policy is silent on them. `ResourceAuthorizationService::authorizedTo()` resolves `attach` and `detach` as: (1) the field-specific policy method (`attachTags`, `detachTags`, …) if it exists; (2) otherwise the generic `attach`/`detach` method if it exists; (3) otherwise the policy's `update` ability on the parent model, through the Gate so a policy `before()` hook runs — a policy without `update` still passes; (4) with no policy registered, `true` as before. Until now step 3 did not exist and the check answered `true`, so on any resource whose policy defined no `attach`/`detach` every panel session could attach, detach and sync relations — e.g. assign itself roles. `sync` keeps using the `attach` ability. All other actions (`view`, `update`, `create`, `delete`, …) are unchanged.
- `GET {resourceKey}/resource/{id}/attachable/{field}` now requires the `attach` ability with field context, exactly like `attach`, and answers `403 {"success":false,"message":"Unauthorized"}` when it is denied. It used to list the attachable records to anyone.
- The `permissions` payload (`attach`, `detach` and the per-field `fields.<key>.attach/detach` entries) and the relation fields' `canAttach`/`canDetach` props follow the same rule, so the frontend hides the buttons the backend now refuses.

  **Behavior change:** a user without `update` on the parent can no longer attach, detach or sync, nor list attachable items, on relations whose policy defines no `attach`/`detach` method. Host apps that relied on the old permissive answer must add `attach`/`detach` (or field-specific) methods to the policy.

## [1.2.6] - 2026-09-28

### Security
- The action-events endpoints (`GET {resourceKey}/resource/{id}/action-events` and `.../action-events/{eventId}`) now resolve the record through the resource's `getQuery()` and require `view` on it, exactly like the show endpoint. They used to answer `200` to any authenticated user — including one with no permission on the resource — and handed over the record's attribute snapshots (`original`, `changes`, `fields`). Now: `403` when the user cannot view the record, `404` when the record does not exist or the resource query does not expose it. **Behavior change:** the history of a record that no longer exists (hard-deleted) is no longer reachable through these endpoints.

### Changed
- The action-events endpoints match events by the model's class name **and** by its morph alias (`getMorphClass()`). Events written by the host app or by Nova for a model registered in a morph map were stored under the alias and never showed up in the record's history.
- The action-events list breaks ties on `id` (`created_at desc, id desc`). Events written in the same second — a detach followed by an attach in one request — came back in arbitrary order and could shuffle between pages.
- The action-events endpoints compare `model_id` as a string. Host apps that widened `action_events.model_id` to a string column (UUID support) only get an index lookup that way; an integer binding made MySQL cast every row. Integer columns are unaffected.

## [1.2.5] - 2026-09-10

### Added
- `Lookup` field (`SchoolAid\Nadota\Http\Fields\Lookup`, type `lookup`, default component `FieldLookup`) — a form-only field that is never persisted. Virtual from its constructor, so it cannot be misconfigured by forgetting `->virtual()`: it contributes no SELECT column, never fills the model, resolves to `null`, and is hidden from index and detail. Its options are served from a Nadota Resource via `->resource()`, using the existing options endpoint and `DefaultOptionsStrategy` — no new strategy is registered. New `nadota.fields.lookup` config entry.
- `Field::scopedBy(string $field, string|Closure|null $target = null, bool $optional = false)` — available on every field. Narrows that field's options query using the current value of another field in the same form, sent by the client as `scope[<field>]`. `$target` is a column on the related model (defaulting to the observed field name in snake_case plus `_id`) or a `fn(Builder $query, mixed $value): Builder` for links through an intermediate relation. With `$optional` false (the default) an observed field with no value makes the options query return nothing. Declaring a scope also registers `dependsOn()` and turns on `clearOnDependencyChange()`, so a stale selection is cleared when the dependency changes. Scopes are keyed by observed field, so re-declaring replaces. Serialized to the client under `dependencies.options.scope` as `{field, optional}` entries; the column is server-side only and never leaves the backend. Applied on all three options code paths (strategy pipeline, paginated endpoint, morph options). See [docs/fields/lookup.md](docs/fields/lookup.md) and [docs/guides/scoped-options.md](docs/guides/scoped-options.md).

  Unlike the generic `filters[]` parameter, scope values are compared exactly (`=` / `whereIn`), never with `like` — `filters[grade_id]=5` also matches 15, 51 and 105 — and the filtered column comes from the resource declaration rather than the request, so a client cannot filter by an arbitrary column. Enforcement is limited to the options query: scopes are **not** checked on store or update.

### Changed
- `tests/ServiceIntegration` is now declared in the `phpunit.xml` / `phpunit.xml.dist` testsuites. The directory existed but was never executed, so its tests gave false assurance. This surfaces 13 pre-existing failures in that directory; they are stale tests, unrelated to any behavior change, and are not fixed here.

## [1.2.0] - 2026-07-14

### Added
- `nadota.filters.boolean.true_label` / `false_label` config — the option labels a `BooleanFilter` (i.e. any filterable `Checkbox`/`Boolean` field) hands to the frontend. Apps whose frontend translates option labels can point them at i18n keys (`'common.yes'`), the same contract the `Status` and `Select` fields already use via `translateLabels()`. Previously the labels were hardcoded to `Sí`/`No`, so an English UI showed Spanish. Defaults keep `Sí`/`No`, so apps that render labels as-is are unaffected.

## [1.1.6] - 2026-06-19

### Fixed
- Relation/action routes (`attach`, `detach`, `sync`, `attachable`, `relation`, `action-events`, `permissions`, `restore`, `force`) no longer constrain the resource `{id}` to `[0-9]+`. That constraint made every request to these endpoints 404 for resources keyed by a string/UUID (e.g. a tenant id like `antiguainternationalschool`), even though the controllers resolve the model via `findOrFail($id)` and handle any key type. Disambiguation is provided by each route's distinct literal segment and declaration order, not by a numeric constraint. The action-event record id (`{eventId}`) remains integer-constrained.

## [1.1.4] - 2026-05-30

### Added
- `ActionEventService::record()` now accepts an optional `?int $actionableId` parameter (appended last, fully backward compatible). It is stored in the `action_events.actionable_id` column, letting callers link an event to the originating record (e.g. the parent route a stop was created from). Defaults to `0` when omitted, preserving previous behavior. The degraded "failed" fallback row also preserves the provided id.

## [1.1.0] - 2026-05-28

### Added
- `ActionEventService::record()` — public, context-free entry point to log action events from jobs, console commands, API endpoints, or controllers outside the Nadota panel. Requires only the affected model; resolves the user via `Auth::id()` or the configured `system_user_id`, so no HTTP request or Nadota resource is needed. Respects queue mode and sensitive-field redaction.

### Changed
- Action event tracking added to attachment services (`BelongsToMany`, `HasMany`, `MorphMany`, `MorphToMany`): `attach`, `detach`, and `sync` operations are now audited. `sync` also captures the previously attached IDs in `original`.
- Attachment tracking is wrapped in a guard + try/catch so a missing resource or logging failure never breaks the attach/detach/sync operation itself.
- Internal `ActionEventService::log()` refactored into a context-free `persist()` core (the vestigial, unused `NadotaRequest` dependency was removed). All existing public methods (`logCreate`, `logUpdate`, `logDelete`, `logRestore`, `logAction`) keep their signatures — fully backward compatible.

## [1.0.26] - 2026-04-25

### Fixed
- `AbstractResourcePersistService::handle()` now re-throws `Illuminate\Validation\ValidationException` instead of swallowing it into a generic 500 response. This lets resources throw `ValidationException::withMessages([...])` from `beforeStore`/`beforeUpdate` hooks and have Laravel render the standard 422 response with field-level errors. The transaction is still rolled back before the exception propagates.

## [1.0.0] - 2025-08-22

### Added
- Initial stable release of SchoolAid Nadota admin panel package
- Complete field system with 18 field types:
  - Basic fields: Input, Hidden, Textarea, Number, Email, URL
  - Selection fields: Select, Radio, Checkbox, CheckboxList, Toggle
  - Date/Time fields: DateTime
  - File upload fields: File, Image
  - Relationship fields: BelongsTo, HasOne, HasMany, BelongsToMany
- Comprehensive trait system for field behaviors:
  - Sortable, Searchable, Filterable traits for data management
  - Validation trait with Laravel validation rules integration
  - Visibility trait for conditional field display
  - DefaultValue trait for setting default values
- Resource-based CRUD interface architecture
- Service-oriented architecture with dependency injection
- Menu system for admin panel navigation
- Filter system for data filtering
- Authorization service integration
- Full test coverage with 294 passing tests
- Laravel 11 and PHP 8.2+ compatibility
- Inertia.js integration for SPA-like functionality

### Security
- MIME type validation for file uploads
- File size limits and extension checking
- Image dimension validation
- Comprehensive input validation
- Safe file metadata extraction

### Changed
- Vendor namespace changed from `said/nadota` to `schoolaid/nadota` for Packagist compatibility

[1.0.0]: https://github.com/schoolaid/nadota/releases/tag/v1.0.0