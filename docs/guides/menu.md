# Menu

Build the admin panel's navigation from your registered resources, organize them into sections, and add custom links.

Nadota assembles a single navigation tree from the resources it discovers. Each resource that is visible and authorized becomes a menu item; resources can also be grouped under named sections. A single endpoint returns the finished tree for the frontend to render.

## How the menu is built

`MenuService::build()` produces the tree:

1. Load all registered resources.
2. Drop resources the current user is not authorized to `viewAny`.
3. Drop resources whose `displayInMenu($request)` returns `false`, or whose `canSee()` callback refuses (`isVisible($request)`).
4. Place each remaining resource as a top-level item, or nest it under a section (when `displayInSubMenu()` returns a non-blank section key).
5. Append any custom items registered with `NadotaService::addMenuItems()`, dropping — at every depth — the ones whose `canSee()` refuses.
6. Sort everything by `order`, recursively (ties keep their registration order).

No entry replaces another: two resources with the same title, two custom sections, or a custom item whose key equals a resource title all appear. The result is serialized by `MenuResource` into a list where each entry is either a menu item or a section (with nested children).

## Controlling a resource's menu entry

Resources use the `ResourceMenuOptions` trait, which provides overridable methods:

```php
use SchoolAid\Nadota\Http\Requests\NadotaRequest;

class PostResource extends Resource
{
    // Return false to hide this resource from the menu entirely
    public function displayInMenu(NadotaRequest $request): bool
    {
        return $request->user()?->isEditor() ?? false;
    }

    // Place under a section; return null for a top-level item
    public function displayInSubMenu(): ?string
    {
        return 'content';
    }

    // Lucide-style icon name; null falls back to the item default
    public function displayIcon(): ?string
    {
        return 'FileText';
    }

    // Lower numbers sort first
    public function orderInMenu(): int
    {
        return 1;
    }
}
```

| Method | Default | Purpose |
|--------|---------|---------|
| `displayInMenu(NadotaRequest)` | `true` | Whether the resource appears at all |
| `displayInSubMenu()` | `null` | Section key to nest under; `null` or a blank string for top level |
| `displayIcon()` | `null` | Icon name (item default is `LayoutPanelTop`) |
| `orderInMenu()` | `1` | Sort order |

The item's label is the resource `title()` (by default the plural of the class name without `Resource`: `PostResource` → `Posts`), its key is the resource key (`post`), and its `apiUrl` / `frontendUrl` are derived from the configured prefixes (`api.prefix`, `frontend.prefix`): `nadota-api/post/resource` and `resources/post`.

A resource can also be hidden from the menu with `canSee()` set in its constructor (the menu instantiates each resource with no arguments).

## Defining sections

When a resource (or custom item) declares a section key, the service looks up a matching `MenuSectionDefinition`. Register definitions with `NadotaService::configureMenuSections()`, typically from a service provider's `boot()`:

```php
use SchoolAid\Nadota\NadotaService;
use SchoolAid\Nadota\Menu\MenuSectionDefinition;

NadotaService::configureMenuSections(fn () => [
    MenuSectionDefinition::make('content', 'Content')
        ->icon('Boxes')
        ->order(1)
        ->collapsible()
        ->visibleWhen(fn ($request) => $request->user()?->isEditor()),
]);
```

`MenuSectionDefinition` builder methods:

| Method | Default | Purpose |
|--------|---------|---------|
| `make(string $key, string $label)` | — | Create a definition |
| `icon(string)` | `null` | Section icon |
| `order(int)` | `0` | Sort order |
| `collapsible(bool)` | `true` | Whether the section can collapse (sent as `collapsible`) |
| `defaultCollapsed(bool)` | `false` | Initial collapsed state (sent as `defaultCollapsed`) |
| `visibleWhen(callable)` | always visible | Visibility predicate (receives the request); a hidden section drops the entries in it |

The callback runs once, the first time a section is looked up; calling `configureMenuSections()` again replaces the definitions.

If a resource references a section key that has no definition, the service falls back to creating a section using the key as its label, the `Boxes` icon and order `2`. When a top-level resource is titled exactly like that key, the section takes that resource's label, icon and order instead and lists the resource itself first, whatever the registration order. A configured section never absorbs a resource: sections and items are separate even when a section key equals a resource title.

## Adding custom menu items

Register extra links (external URLs, dashboards, etc.) with `NadotaService::addMenuItems()`:

```php
use SchoolAid\Nadota\NadotaService;
use SchoolAid\Nadota\Menu\MenuItem;

NadotaService::addMenuItems(fn ($request) => [
    // label, key, icon, apiUrl, frontendUrl, parent section key, children, order, isResource
    MenuItem::make('Reports', 'reports', 'BarChart', null, '/reports')
        ->order(5),
]);
```

`label` and `key` are required. Custom items respect their own visibility (`canSee()` / `isVisible($request)`, checked at every depth, including the children of a custom `MenuSection`), can be nested by setting a parent section key, can carry their own `children` (serialized like a section's), and are sorted alongside resource items. A `MenuItem` can also be created directly from a resource with `MenuItem::fromResource(PostResource::class)`: it gets the same label, key, icon, URLs, order and `isResource: true` as the item the service builds, with `displayInSubMenu()` as its parent.

## Fully replacing the menu

To bypass the automatic builder entirely, provide your own callback. Whatever it returns is sent back as the menu response:

```php
NadotaService::prepareMenuUsing(fn ($request) => $myCustomMenu);
```

## Endpoint

```http
GET /nadota-api/menu
```

Returns the navigation tree. Items and sections have different shapes.

Menu item:

```json
{
  "label": "Posts",
  "key": "post",
  "icon": "FileText",
  "apiUrl": "nadota-api/post/resource",
  "frontendUrl": "resources/post",
  "children": [],
  "order": 1,
  "isResource": true
}
```

`children` holds the item's own children (same shapes, recursively); it is `[]` for resources.

Section (identified by `isSection: true`, with nested `children`):

```json
{
  "isSection": true,
  "title": "Content",
  "icon": "Boxes",
  "enableSearch": false,
  "children": [
    { "label": "Posts", "key": "post", "icon": "FileText", "apiUrl": "...", "frontendUrl": "...", "children": [], "order": 1, "isResource": true }
  ],
  "order": 1,
  "collapsible": true,
  "defaultCollapsed": false
}
```

The response wraps the list in a `data` key — `{"data": [ … ]}` — already sorted by `order`. (A `prepareMenuUsing()` callback's result is returned as is.) See [API routes](../api/routes.md) and [API responses](../api/responses.md).

## Internals

For the deeper mechanics — the `MenuItem` / `MenuSection` value objects, the `MenuItemInterface` contract, how `MenuService` converts the structure and sorts recursively, and the resource serializers — see [Menu internals](../internals/menu.md).

## Related

- [Resources](resources.md) — defining resources that populate the menu
- [Authorization](authorization.md) — the `viewAny` check that filters the menu
- [API routes](../api/routes.md), [API responses](../api/responses.md)
