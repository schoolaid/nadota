# Menu System (Internals)

How Nadota assembles the admin navigation menu at request time from discovered resources, host-app callbacks, and configured sections. Namespace `SchoolAid\Nadota`. For the user-facing configuration guide, see [menu guide](../guides/menu.md).

> The menu is built **in-memory per request** from the resource registry. There is no `menus` database table, Eloquent `Menu` model, or Blade component layer — any earlier documentation describing a DB-backed/Blade menu is obsolete (see [discrepancies](#discrepancies-with-old-docs)).

## Overview

```
GET /menu
   └─ MenuController::menu(NadotaRequest)
        └─ MenuServiceInterface::build()        (bound → MenuService)
             ├─ host callback override?         NadotaService::$prepareMenuUsing
             ├─ ResourceManager::getResources() filtered by viewAny authorization
             ├─ one entry per visible resource   [MenuItem, section key|null]
             ├─ host extra items                NadotaService::$addMenuItems (canSee at every depth)
             ├─ placeEntries() → list of MenuItemInterface (items and sections)
             └─ recursive sort by order → MenuResource (JSON, wrapped in "data")
```

## Entry point

`src/Http/Controllers/MenuController.php` is a `readonly` controller that injects the contract and delegates:

```php
public function __construct(protected MenuServiceInterface $menuService) {}

public function menu(NadotaRequest $request)
{
    return $this->menuService->build($request);
}
```

`MenuServiceInterface` (`src/Contracts/MenuServiceInterface.php`) declares the single method `build(NadotaRequest $request)`. It is bound to `MenuService` as a singleton in `ServiceBindingServiceProvider`. The route `GET /menu` is named `nadota.api.menu`.

## MenuService::build()

`src/Http/Services/MenuService.php` is the whole algorithm. Steps in order:

### 1. Full override hook

```php
if (NadotaService::$prepareMenuUsing) {
    return call_user_func(NadotaService::$prepareMenuUsing, $request);
}
```

If the host app registered `NadotaService::prepareMenuUsing(...)`, that callback wholly replaces the default builder and its return value is returned verbatim.

### 2. Authorization filtering

```php
$resources = ResourceManager::getResources();
$resourceAuthorization = app(ResourceAuthorizationInterface::class);

$resources = $resources->filter(fn ($resource) =>
    $resourceAuthorization->setModel($resource['model'])->authorizedTo($request, 'viewAny'));
```

Every registered resource is tested against the `viewAny` policy ability; unauthorized resources never enter the menu.

### 3. One entry per resource

For each remaining resource the service instantiates it and skips it if `displayInMenu($request)` is false or `isVisible($request)` (the `VisibleWhen` trait, i.e. a `canSee()` callback set in the constructor) refuses. Otherwise it builds a `MenuItem` from resource metadata:

```php
$menuItem = new MenuItem(
    $resourceInstance->title(),
    $resourceInstance->getKey(),
    $resourceInstance->displayIcon(),
    $resourceInstance->apiUrl(),
    $resourceInstance->frontendUrl(),
    null,                              // parent set via section placement, not constructor
    [],
    $resourceInstance->orderInMenu(),
    true                               // isResource = true
);
```

and records it as an entry `[$menuItem, $sectionKey]`, where the section key is `displayInSubMenu()` trimmed, and `null` (top level) when it is `null` or blank.

### 4. Host-supplied extra items

Extra items (registered via `NadotaService::addMenuItems(...)`) are skipped when `isVisible($request)` refuses; their children are filtered the same way at every depth. Each becomes an entry `[$item, trimmed getParent()]`, after the resources.

### 5. Placement (`placeEntries()`)

Entries are placed in order into a **list** (nothing is keyed by title or key, so no entry overwrites another), with sections tracked by key in a separate map:

- Top-level entries are appended.
- An entry with a section key goes into that section, created on first use:
  - a configured definition (`NadotaService::getMenuSection($key)`, registered through `configureMenuSections(...)`): `toMenuSection()` when `isVisible($request)`; otherwise the section is dropped with every entry in it;
  - no definition, but a top-level **resource** titled exactly like the key: that resource *hosts* the section — the section takes its label, icon and order and lists it first. This is decided before placement, so the result does not depend on registration order;
  - otherwise a fallback `MenuSection($key, 'Boxes')` (order 2).
- A configured section never absorbs a resource of the same title: sections and items are separate namespaces.

### 6. Sort

- `sortMenuRecursively()` `usort`s by `getOrder()` ascending (stable, so ties keep registration order) and recurses into children.
- Returns `new MenuResource($finalMenu)`.

## Menu model objects (`src/Menu/`)

### MenuItem

`src/Menu/MenuItem.php` implements `MenuItemInterface`, uses `Makeable` and `VisibleWhen`. Properties: `label` and `key` (required), `icon` (default `'LayoutPanelTop'`), `apiUrl`, `frontendUrl`, `parent`, `children`, `order` (default `2`), `isResource` (default `false`). `fromResource($resource)` builds the same item the service builds (order `orderInMenu()`, `isResource = true`), with `displayInSubMenu()` as its parent. Exposes the full `MenuItemInterface` getter surface plus `addChild()`, `order()`, and `setChildren()`.

### MenuSection

`src/Menu/MenuSection.php` also implements `MenuItemInterface` (uses `VisibleWhen`). It represents a grouping: `title`, `icon`, `children`, `enableSearch`, `order` (default `2`), plus `collapsible` (default `true`) and `defaultCollapsed` (default `false`) with fluent setters `collapsible()` / `defaultCollapsed()`. `getKey()` returns `''`, `getApiUrl()`/`getFrontendUrl()`/`getParent()` return `null` — a section is a container, not a navigable target. `isSearchEnabled()` exposes `enableSearch`.

### MenuSectionDefinition

`src/Menu/MenuSectionDefinition.php` is the host-facing builder for sections (registered via `NadotaService::configureMenuSections()`), separate from the runtime `MenuSection`. Fluent setters: `make(key, label)`, `icon()`, `order()`, `collapsible()`, `defaultCollapsed()`, `visibleWhen(callable)`. `isVisible($request)` evaluates the `visibleWhen` callback (true if none set). `toMenuSection($children = [])` materializes a runtime `MenuSection` (label, icon, children, order, `enableSearch = false`, `collapsible`, `defaultCollapsed`).

## JSON serialization (`src/Http/Resources/Menu/`)

`MenuResource` (a `ResourceCollection`) maps each `MenuItemInterface`, dispatching by concrete type:

```php
return $this->collection->map(fn (MenuItemInterface $item) =>
    $item instanceof MenuSection
        ? (new MenuSectionResource($item))->toArray($request)
        : (new MenuItemResource($item))->toArray($request))->all();
```

`MenuItemResource` output:

```json
{
  "label": "...",
  "key": "...",
  "icon": "...",
  "apiUrl": "...",
  "frontendUrl": "...",
  "children": [ /* the item's children, serialized like a MenuResource */ ],
  "order": 2,
  "isResource": true
}
```

`MenuSectionResource` output (children are recursively wrapped in a `MenuResource`):

```json
{
  "isSection": true,
  "title": "...",
  "icon": "...",
  "enableSearch": false,
  "children": [ /* MenuResource */ ],
  "order": 2,
  "collapsible": true,
  "defaultCollapsed": false
}
```

The endpoint wraps the list in `{"data": [ … ]}` (a `ResourceCollection` is wrapped by default).

## Extension points (NadotaService)

Configured from the host app (typically in a service provider). All live in `src/NadotaService.php`:

- `prepareMenuUsing(callable)` — replace the entire builder.
- `addMenuItems(callable)` — append extra `MenuItem`/`MenuSection` objects.
- `configureMenuSections(callable)` — register `MenuSectionDefinition[]`; evaluated lazily, once, by `getMenuSections()` / `getMenuSection($key)`. Registering a new callback drops the definitions read from the previous one.

## Discrepancies with old docs

`docs/menu-technical.md` (legacy, Spanish/English mix) does **not** match the current implementation and should not be relied on:

- Describes a `menus` DB table, an Eloquent `Menu` model, `MenuData` DTO, and CRUD methods (`createMenu`, `updateMenu`, `deleteMenu`, `getMenuBySlug`). None exist — `MenuServiceInterface` declares only `build()`.
- Describes Blade `View/Components/Menu/*` (`MenuBar`, `MenuItem`, `MenuButton`). Nadota is API-only; there are no Blade menu components.
- Describes `Cache::remember` slug-based caching. The real `MenuService` performs no caching; it rebuilds per request.
- Real namespaces are `SchoolAid\Nadota\Menu\*` and `SchoolAid\Nadota\Http\Resources\Menu\*`, not the `Data/`, `Models/`, `View/` paths the old doc lists.

## Related documents

- [Menu guide](../guides/menu.md)
- [Architecture](./architecture.md)
- [API routes](../api/routes.md)
