# Audit — Menu

Functional audit of the navigation menu: how `GET /nadota-api/menu` is built, every extension
point, what the tests cover, and the issues found. First written against 1.3.0 (2026-11-02);
**updated 2026-11-28** against 1.7.1 plus the `audit/menu` fixes (AUD-001…011, CORE-006), so this
page describes the current code. Issues are described in full in
[`docs/testing/findings/audit.md`](../testing/findings/audit.md).

## Purpose

The menu endpoint returns the navigation tree for the SPA: one item per registered resource the
user may `viewAny`, optionally grouped into sections, plus links the application adds. It is built
in memory on every request; there is no table, no cache and no Blade layer.

## Pieces

| Piece | File | Role |
|-------|------|------|
| Route | `routes/api.php:14` | `GET /menu` → `MenuController::menu`, name `nadota.api.menu`, protected middleware group |
| Controller | `src/Http/Controllers/MenuController.php` | `readonly`; delegates to `MenuServiceInterface::build()` |
| Service | `src/Http/Services/MenuService.php` | The whole algorithm (bound as a singleton in `ServiceBindingServiceProvider`) |
| Registry | `src/NadotaService.php` | Static hooks: `prepareMenuUsing`, `addMenuItems`, `configureMenuSections`, section cache, excluded resources |
| Value objects | `src/Menu/MenuItem.php`, `MenuSection.php`, `MenuSectionDefinition.php` | Items, runtime sections, host-facing section definitions |
| Serializers | `src/Http/Resources/Menu/MenuResource.php`, `MenuItemResource.php`, `MenuSectionResource.php` | JSON shape |
| Resource hooks | `src/Http/Traits/ResourceMenuOptions.php`, `Resource::displayIcon()` / `title()` / `apiUrl()` / `frontendUrl()` | Per-resource menu options |

## Flow

```mermaid
flowchart TD
    A[GET /nadota-api/menu] --> B[MenuController::menu]
    B --> C{NadotaService::$prepareMenuUsing set?}
    C -- yes --> Z1[return callback result verbatim<br/>no authorization, no building]
    C -- no --> D[ResourceManager::getResources]
    D --> E[filter: ResourceAuthorizationInterface<br/>setModel(model)->authorizedTo(request, 'viewAny')]
    E --> F[foreach resource: new $class]
    F --> G{displayInMenu(request) and isVisible(request)?}
    G -- false --> F
    G -- true --> H[entry: MenuItem(title, key, displayIcon, apiUrl, frontendUrl,<br/>null, [], orderInMenu, isResource=true), trim(displayInSubMenu()) or null]
    H --> L{NadotaService::$addMenuItems set?}
    L -- yes --> M[foreach custom item: skip if !isVisible(request),<br/>drop hidden children at every depth, entry: item, trim(getParent()) or null]
    L -- no --> N
    M --> N[placeEntries: append top-level entries to a list;<br/>sections created on first use, kept in a separate map]
    N --> N1{section source}
    N1 -- definition --> N2[toMenuSection() if visibleWhen allows,<br/>else the section and its entries are dropped]
    N1 -- top-level resource titled like the key --> N3[that resource hosts the section:<br/>its label, icon, order; listed first]
    N1 -- neither --> N4["MenuSection(key, 'Boxes'), order 2"]
    N2 --> O
    N3 --> O
    N4 --> O[sortMenuRecursively: usort by getOrder(), stable on ties]
    O --> P[MenuResource → JSON wrapped in data]
```

Order of operations that matters:

1. **Authorization first**, through the bound `ResourceAuthorizationInterface` (the real service asks the
   model's policy; no policy ⇒ allowed — the default `auth` middleware keeps guests out, AUD-012).
2. **`displayInMenu($request)`** and **`isVisible($request)`** (`canSee()`) second; both receive the
   `NadotaRequest`.
3. Placement: entries go into a **list**, so nothing is keyed by title or key and no entry overwrites
   another (AUD-001/002). Sections are tracked in their own map; a section key equal to a resource title
   never swallows that resource (AUD-003). A blank section key means top level.
4. Custom items are added after every resource; with the list they can no longer collide with one.
5. Sorting is by `order` only (PHP 8 `usort` is stable, so ties keep registration order), recursively.

### Default values that decide the order

| Element | Default order | Source |
|---------|---------------|--------|
| Resource item | `1` | `ResourceMenuOptions::orderInMenu()` |
| `MenuItem` created by hand | `2` | `MenuItem::__construct` |
| Fallback section (key without definition) | `2` | `new MenuSection($key, 'Boxes')` |
| Section from a definition | `0` | `MenuSectionDefinition::$order` |
| `MenuSection` created by hand | `2` | `MenuSection::__construct` |

So, by default: definition-based sections first, then resources, then custom items and fallback sections.
A fallback section hosted by a resource takes that resource's order.

## JSON contract (as served)

```json
{
  "data": [
    { "label": "Students", "key": "student", "icon": "LayoutPanelTop",
      "apiUrl": "nadota-api/student/resource", "frontendUrl": "resources/student",
      "children": [], "order": 1, "isResource": true },
    { "isSection": true, "title": "Content", "icon": "Folder", "enableSearch": false,
      "children": [ { "label": "…", "key": "…", "…": "…" } ], "order": 0,
      "collapsible": true, "defaultCollapsed": false }
  ]
}
```

- The tree is wrapped in `data` (the guide now says so — AUD-010).
- Item keys are **singular** route keys (`student`, `student-profile`); labels default to the plural
  class name without `Resource`: "Students", "Student Profiles" (CORE-006).
- `apiUrl`/`frontendUrl` have **no leading slash** and use `nadota.api.prefix` / `nadota.frontend.prefix`;
  the routes are mounted on `nadota.api.prefix` too (CORE-001).
- Items serialize their own `children` (AUD-004; `[]` for resources); sections carry `collapsible` and
  `defaultCollapsed` (AUD-006) but no `key`.

## Extension points

### 1. Per resource (`ResourceMenuOptions` + `Resource`)

```php
class PostResource extends Resource
{
    protected ?string $title = 'Articles';       // label (default "Posts")
    protected ?string $displayIcon = 'FileText';  // icon (default LayoutPanelTop)

    public function displayInMenu(NadotaRequest $request): bool
    {
        return $request->user()?->can('publish-posts') ?? false;   // hide per request
    }

    public function displayInSubMenu(): ?string
    {
        return 'content';   // section key; null or blank = top level
    }

    public function orderInMenu(): int
    {
        return 3;           // lower first; default 1
    }
}
```

`Resource::canSee()` (trait `VisibleWhen`) also hides a resource from the menu (AUD-011), but the menu
instantiates the resource with no arguments, so the callback has to be set in its constructor;
`displayInMenu()` is the simpler hook.

### 2. Section definitions (`NadotaService::configureMenuSections`)

```php
NadotaService::configureMenuSections(fn () => [
    MenuSectionDefinition::make('content', 'Content')
        ->icon('Folder')
        ->order(0)
        ->visibleWhen(fn ($request) => $request->user()?->isEditor()),
]);
```

- Evaluated lazily on the first lookup and kept in a static; calling `configureMenuSections()` again drops
  the cached definitions (AUD-009). A process that needs per-request sections (tenants under Octane)
  re-registers the callback per request.
- A hidden definition (`visibleWhen` false) drops every resource and custom item placed in it.
- `collapsible()` / `defaultCollapsed()` are emitted on the section (AUD-006).
- A key that has no definition creates a fallback section labelled with the key, icon `Boxes`, order 2 —
  or, when a top-level resource is titled exactly like the key, a section hosted by that resource (its
  label, icon and order, the resource listed first), whatever the registration order (AUD-003).

### 3. Custom items (`NadotaService::addMenuItems`)

```php
NadotaService::addMenuItems(fn (NadotaRequest $request) => [
    // label, key, icon, apiUrl, frontendUrl, parent (section key), children, order
    MenuItem::make('Reports', 'reports', 'BarChart', null, '/reports')->order(5),
    MenuItem::make('Drafts', 'drafts', null, null, '/drafts', 'content'),        // into section "content"
    MenuItem::make('Billing', 'billing')->canSee(fn ($r) => $r->user()?->isAdmin()),
]);
```

- The callback receives the request; `canSee()` is honoured at every depth, including the children of a
  custom `MenuSection` or `MenuItem` (AUD-005).
- A `MenuItem`'s children are serialized (AUD-004); every top-level custom `MenuSection` survives (AUD-002).
- `MenuItem` requires label and key (AUD-008); `order()` takes an int. `MenuItem::fromResource()` builds
  the same item the service builds — order `orderInMenu()`, `isResource = true` (AUD-007).

### 4. Replace the whole builder (`NadotaService::prepareMenuUsing`)

```php
NadotaService::prepareMenuUsing(fn (NadotaRequest $request) => response()->json(['data' => $myTree]));
```

The return value is sent as is: **no authorization filtering, no sorting, no wrapping**.

### 5. Swap the service

Bind your own `MenuServiceInterface` (single method `build(NadotaRequest $request)`) after the package
provider registers; the controller resolves it from the container.

### 6. Excluding resources

`NadotaService::excludeResources([...])` removes resources from the registry (so from the menu and the
API). Called before the package boots (an application provider's `register()`) it is applied when the
package registers the resources; called later (`boot()`) it removes them right away (AUD-036).

## Authorization and visibility summary

| Gate | Where | Honoured |
|------|-------|----------|
| Policy `viewAny` on the model | `MenuService::build()` | yes (no policy ⇒ visible, AUD-012) |
| `displayInMenu($request)` | per resource | yes |
| `Resource::canSee()` | per resource | yes (AUD-011; set it in the constructor) |
| `MenuSectionDefinition::visibleWhen()` | per section | yes |
| `MenuItem/MenuSection::canSee()` top-level custom | per item | yes |
| `canSee()` on children of a custom section | nested | yes (AUD-005) |
| Route middleware | `nadota.middlewares` | default `['api', 'auth']` (AUD-012), applied whether or not the config is published (AUD-030) |

Built-in `ActionEventResource` is hidden (`displayInMenu()` returns false); its routes answer only read
abilities, and only with a registered `ActionEvent` policy (AUD-028).

## Test coverage

| Behaviour | Test |
|-----------|------|
| `MenuItem` defaults, `make()` arguments, `order()`, children API, `canSee()`, `fromResource()` | `tests/Unit/Menu/MenuItemTest.php` |
| `MenuSection` defaults, container semantics, `canSee()` | `tests/Unit/Menu/MenuSectionTest.php` |
| `MenuSectionDefinition` builder, `visibleWhen` receives the request, `toMenuSection()` | `tests/Unit/Menu/MenuSectionDefinitionTest.php` |
| JSON shapes of item/section, type dispatch, recursive nesting | `tests/Unit/Menu/MenuResourceTest.php` |
| Build: item fields, prefixes, `viewAny` filtering, `displayInMenu`, ordering + stable ties, fallback, hosted and defined sections, hidden sections, trimming and blank keys, shared titles, several custom sections, custom items (top level, in sections, `canSee` at every depth), collapsing flags, `prepareMenuUsing` bypass | `tests/Unit/Menu/MenuServiceTest.php` |
| Static registry: callbacks, lazy evaluation reset by a new callback, exclusions | `tests/Unit/Menu/NadotaServiceTest.php` |
| Trait defaults, `$displayIcon`, `Resource::canSee()` | `tests/Unit/Menu/ResourceMenuOptionsTest.php` |
| HTTP: fixture domain, wrapper, singular keys, real policy denial, ActionEventResource hidden, request reaches `displayInMenu`, sections + custom items, `prepareMenuUsing` response, guest access | `tests/Feature/Http/Menu/MenuEndpointTest.php` |

Fixtures: `tests/Fixtures/Menu/` — `AbstractMenuFixture` (menu options from a static map, reset with
`MenuState::reset()`), `MenuAlpha|Beta|Gamma|DeltaResource`, `DenyViewAnyPolicy`, `MenuState`
(resets every `NadotaService` static and, with `resetRegistry()`, the `ResourceManager`).

Not covered: a custom `MenuServiceInterface` binding (trivial container swap).

## Issues

Status as of 2026-11-28 (`audit/menu`): AUD-001…011 fixed, AUD-012 fixed in `c12db48`.

| ID | Summary | Severity |
|----|---------|----------|
| [AUD-001](../testing/findings/audit.md#aud-001--resources-sharing-a-title-collapse-into-one-menu-item) | Resources sharing a title collapse into one item | medium |
| [AUD-002](../testing/findings/audit.md#aud-002--top-level-custom-menusections-overwrite-each-other) | Top-level custom sections overwrite each other | medium |
| [AUD-003](../testing/findings/audit.md#aud-003--section-placement-loses-resources-in-three-edge-cases) | Section placement loses resources (order-dependent, key = title, blank key) | medium |
| [AUD-004](../testing/findings/audit.md#aud-004--menuitemresource-never-serializes-a-menuitems-children) | `MenuItem` children never serialized | low |
| [AUD-005](../testing/findings/audit.md#aud-005--children-of-a-custom-section-are-not-visibility-filtered) | Nested custom children ignore `canSee` | medium |
| [AUD-006](../testing/findings/audit.md#aud-006--collapsible--defaultcollapsed-never-reach-the-menu-json) | `collapsible`/`defaultCollapsed` not emitted | low |
| [AUD-007](../testing/findings/audit.md#aud-007--menuitemfromresource-ignores-order-and-isresource) | `fromResource()` ignores order / `isResource` | low |
| [AUD-008](../testing/findings/audit.md#aud-008--menuitem-constructor-implicit-nullable-labelkey-on-non-nullable-properties) | `MenuItem::make()` without args → TypeError | low |
| [AUD-009](../testing/findings/audit.md#aud-009--menu-section-definitions-are-cached-forever-after-the-first-read) | Section definitions cached forever | low |
| [AUD-010](../testing/findings/audit.md#aud-010--menu-docs-contradict-the-endpoint) | Menu docs contradict the endpoint | low |
| [AUD-011](../testing/findings/audit.md#aud-011--resourcecansee-has-no-effect-on-the-menu) | `Resource::canSee()` ignored | low |
| [AUD-012](../testing/findings/audit.md#aud-012--default-install-serves-the-menu-and-crud-to-guests) | Guests get the menu and CRUD by default | medium |
| Related | CORE-001 (one prefix key), CORE-006 (titles drop "Resource"), AUD-028, AUD-030, AUD-036 — all fixed | |
