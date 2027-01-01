> Copia del mapa del módulo `resources` del panel de MarketAid (`docs/modules/resources/README.md`, rama
> `feat/nadota-unificar`, f2f31bb9) al sacar el paquete, el 2026-12-09. Las rutas `src/modules/resources/` y
> `src/modules/nadota/` de aquí son `frontend/src/resources/` y `frontend/src/nadota/` de este repo; lo que dice
> de la app (router, `src/plugins/nadota.ts`) es de la app anfitriona. `../README.md` manda.

# `resources` — motor genérico de recursos nadota (legacy adapter layer)

Monta las rutas genéricas `/resources/:resourceName` (index/create/show/edit) para
**cualquier** recurso backend sin código frontend dedicado, y además presta
infraestructura (permisos, repository adapter) a varias vistas **Show a medida**
de otros módulos. Es la capa que conecta la API legacy `/nadota-api/{resource}/...`
con los componentes genéricos de `nadota` (`IndexView`/`ShowView`/`CreateView`).

No confundir con `nadota` (el motor de campos/CRUD en sí, ver
[nadota/README.md](../nadota/README.md)): `resources` es un **consumidor** de nadota,
con su propia capa de adapters porque la API de este módulo (`ResourceField`,
`ResourceInfo`, endpoints separados `/info` `/fields` `/filters` `/resource/config`)
antecede y no calza 1:1 con los tipos de `nadota`.

**Este módulo tiene una cantidad inusualmente alta de código muerto** (composables,
stores y vistas nunca invocados, remanentes de al menos dos migraciones incompletas:
legacy→nadota, y luego config-separado→config-unificado). Ver sección Gotchas antes
de "arreglar" o extender algo aquí — puede que ya haya un reemplazo vivo.

## Mapa de carpetas

```
resources/
├── views/
│   ├── ResourceIndex.vue          # Shell: MainLayout + ResourceIndexWrapper + <RouterView/> (show/create/edit)
│   ├── ResourceIndexWrapper.vue   # Resuelve custom component (info.components.index) vs ResourceIndexContent
│   ├── ResourceIndexContent.vue   # Index real: useResourceIndex() + nadota <IndexView> + export dialog
│   ├── ResourceShowWrapper.vue    # Resuelve custom component (info.components.show) vs ResourceShow
│   ├── ResourceShow.vue           # Show real: useGetResourceConfig() + adapters + nadota <ShowView>; usa utils/resourceTitles
│   ├── ResourceCreateWrapper.vue  # Resuelve custom component (info.components.create) vs ResourceCreate
│   ├── ResourceCreate.vue         # Create real: useResourceCreate() + nadota <CreateView>
│   ├── ResourceEditWrapper.vue    # Resuelve custom component (info.components.update) vs ResourceEdit
│   ├── ResourceEdit.vue           # Edit real: useResourceEdit() + nadota <CreateView> (mode update)
│   ├── ResourceDelete.vue         # ☠️ VACÍO — ver Gotchas
│   ├── ResourceForceDelete.vue    # ☠️ VACÍO — ver Gotchas
│   ├── ResourceRestore.vue        # ☠️ VACÍO — ver Gotchas
│   └── components/
│       ├── FormLoadFailedNotice.vue   # Lo que se ve en vez del formulario de crear/editar si su carga falló
│       └── loaders/LoaderIndex.vue, LoaderShow.vue
├── composables/
│   ├── index-view/                       # + index.ts (barrel) y README.md (ver nota bajo el árbol)
│   │   ├── useResourceIndex.ts           # ✅ VIVO — unificado, usa useGetResourceConfig (1 sola request)
│   │   ├── useResourceIndexRepository.ts # ✅ VIVO — wrapper reactivo de NadotaResourceRepository
│   │   ├── useResourceIndexActions.ts    # ✅ VIVO — row actions CRUD hardcoded
│   │   ├── useResourceIndexBulkActions.ts# ✅ VIVO — bulk actions (solo demo "show ids")
│   │   ├── useResourceIndexConfig.ts     # ☠️ MUERTO — versión pre-unificación (useGetInfoResource+useGetFieldsResource)
│   │   └── useResourceIndexFilters.ts    # ☠️ MUERTO — filtros standalone, superseded por adapter inline en useResourceIndex
│   ├── useGetResourceCreateForm.ts       # ✅ VIVO — alias de useGetResourceCreate; usado por useResourceCreate (registra el título del recurso)
│   ├── useGetInfoResource.ts             # ⚠️ VIVO pero solo vía useResourceStore (pinia) — endpoint /resource/info
│   ├── useGetFieldsResource.ts           # ☠️ MUERTO — solo lo usaba useResourceIndexConfig (muerto). Endpoint /fields
│   ├── useGetFiltersResource.ts          # ⚠️ VIVO solo vía adapters/filters
│   ├── useGetResourceConfig.ts           # ✅ VIVO — endpoint unificado /resource/config (resource+fields+filters+actions+export)
│   ├── useGetResourcePermissions.ts      # ✅ VIVO — muy reusado fuera del módulo, ver Integraciones
│   ├── freshFormQuery.ts                 # ✅ VIVO — cómo leen crear y editar: nunca de una copia, una vez por apertura
│   ├── useResourceCreate.ts              # ✅ VIVO — usado por ResourceCreate.vue
│   ├── useResourceEdit.ts                # ✅ VIVO — usado por ResourceEdit.vue (implementación independiente, NO reusa useResourceCreate)
│   └── useResourceExport.ts              # ✅ VIVO — usado por ResourceIndexContent.vue (export CSV/Excel/PDF)
├── infrastructure/
│   ├── ApiResourceRepository.ts          # Cliente legacy: index/info/filters/show/create/store/update/getActions/executeAction
│   ├── ApiResourceManagerRepository.ts   # Cliente legacy: store/update/destroy/destroyForce/restore
│   └── NadotaResourceRepository.ts       # ✅ Adapter: envuelve los dos de arriba como BaseRepository<Resource> de nadota
├── adapters/
│   ├── resourceToCreateConfig.ts         # ResourceField[] → CreateViewConfig de nadota (create Y update)
│   ├── resourceToShowConfig.ts           # ResourceField[] → ShowViewConfig de nadota (fields/sections/paginatedRelation)
│   ├── resourceActionAdapter.ts          # ApiAction → TableAction/ShowAction — ⚠️ mitad viva, ver Gotchas
│   ├── resourceSectionAdapter.ts         # secciones del /resource/config → ShowSection[]
│   └── filters/
│       ├── useResourceFiltersAdapter.ts  # ResourceFilter[] → DynamicFiltersConfig (nadota filters v1)
│       └── README.md                     # doc interna, correcta en su alcance (no confundir con este README)
├── utils/
│   ├── resourceFieldAdapter.ts           # ResourceField/ResourceFieldConfig → ColumnConfig de nadota (para IndexView)
│   ├── resourceTitles.ts                 # ✅ VIVO — registerResourceTitle/getResourceTitle (título i18n por resourceName, para breadcrumb/Show)
│   ├── exportError.ts                    # ✅ VIVO — export fallido: readBlobErrorBody (el cuerpo del error llega como Blob: lo lee como JSON, en el mismo error) y exportErrorMessage (message de un 4xx, y sin message nadota.exportFailed; 5xx → nadota.serverError; sin respuesta → nadota.connectionError)
│   └── resourceErrorMessage.ts           # ✅ VIVO — texto del toast al fallar eliminar/restaurar (FK, 403, motivo en `error` tras el «Failed to …» de nadota) y crear/editar (422 → «Revisa el campo marcado»)
├── stores/ (Pinia)
│   └── resource.ts        # ✅ VIVO — único store: `info` (custom component overrides) + resourceKey
├── interfaces/            # Resource, ResourceField, ResourceInfo, ResourceConfig, ResourceFilter,
│   │                       # ResourcePermissions, ResourceRepository, ResourceManagerRepository,
│   │                       # ResourceConfig: respuesta de /resource/config; `ResourceMeta.title?` (desde 06c789d) es la clave i18n del recurso, lo que la API manda hoy en vez de `label`
│   ├── pagination/         # Links.ts, Meta.ts — forma de links/meta de Laravel (solo los usa ResourceIndexResponse)
│   └── responses/          # ResourceIndexResponse (+ info/filters), ResourceManagerResponse (store/update/destroy/
│                           # destroyForce/restore) y ResourcePermissionsResponse (permisos + URLs por id)
└── docs/api/FILTERS_TECHNICAL.md  # doc interna backend↔frontend de filtros nadota v1, correcta y detallada
```

`composables/index-view/README.md` es doc interna vieja de esa carpeta: sigue describiendo
`useResourceIndexConfig`/`useResourceIndexFilters` como piezas vigentes, pero ambos están
muertos (ver Gotchas) — usa este README.

Los MD sueltos `ESTADO_ACTUAL.md` y `MIGRATION_TO_NADOTA.md` que antes vivían a nivel
de `src/modules/resources/` se borraron en 4e6af49 (2026-07-20); ya no existen.

## Router

Registrado en `src/modules/resources/routes.ts` (hasta la fase 1 de nadota vivía en `src/router/resource.ts`, que ya no existe), exportado como `resourceRoutes` (una sola
familia de rutas, sin lazy-loading — todos los `views/Resource*.vue` se importan
top-level ahí):

| Path | Name | Componente | Notas |
|---|---|---|---|
| `/resources/:resourceName` | `resources` | `ResourceIndex` | monta `ResourceIndexWrapper` + `<RouterView/>` para hijos |
| `.../create` | `resources.create` | `ResourceCreateWrapper` | |
| `.../:resourceId` | `resources.show` | `ResourceShowWrapper` | |
| `.../:resourceId/edit` | `resources.edit` | `ResourceEditWrapper` | hija de `resources.show` |
| `.../:resourceId/delete` | `resources.delete` | `ResourceDelete` | hija de `resources.show`; ☠️ vacío, ver Gotchas |
| `.../:resourceId/force-delete` | `resources.force.delete` | `ResourceForceDelete` | hija de `resources.show`; ☠️ vacío |
| `.../:resourceId/restore` | `resources.restore` | `ResourceRestore` | hija de `resources.show`; ☠️ vacío |

El breadcrumb de `/resources/:resourceName` usa `getResourceTitle(resourceName)` de
`utils/resourceTitles.ts`: el título i18n que llega en `resource.title` de la config o, mientras
no llega, la clave por convención de nadota (`purchase-order` → `purchaseOrderResource.title`, en
`nadota-*.json`). Eso cubre las pantallas propias que cuelgan de un recurso (`/orders/:id/edit`,
`/plans/create`) al entrar directo, sin config cargada. Solo cae al slug formateado si ninguna de
las dos tiene traducción.

## Flujo Index

```
ResourceIndex.vue (shell)
  └─ ResourceIndexWrapper.vue
       ├─ lee useResourceStore().info.components.index (custom override, resolveCustomComponent sobre el mapa de createNadota)
       └─ si no hay override → ResourceIndexContent.vue
            └─ useResourceIndex()                         [composables/index-view/useResourceIndex.ts]
                 ├─ useResourceIndexRepository()  → NadotaResourceRepository(resourceName)
                 ├─ useGetResourceConfig(resourceName)     [1 sola request: GET /nadota-api/{r}/resource/config]
                 │    → resource, indexFields, filters, indexActions, exportConfig, pollingInterval
                 ├─ useResourceIndexActions() / useResourceIndexBulkActions()  → CRUD row/bulk actions hardcoded
                 └─ useResourceFiltersAdapter(filters)     → DynamicFiltersConfig (nadota filters v1)
            └─ <IndexView :repository :config :params :filters-config :filters :api-actions :can-export ...>
            └─ deep-link de filtros: al llegar la config, siembra `appliedFilters` desde route.query
               (solo keys que el recurso declara como filtro), una vez por recurso —
               `utils/seedFiltersFromQuery.ts`. Ojo: la PRIMERA config llega sin campos (antes de que
               responda `resource/filters`); esa vuelta no cuenta. Hasta el 2026-10-07 contaba, y
               ningún deep-link filtraba (abrían la lista completa)
            └─ <ExportDialog> si canExport
```

## Flujo Show

`ResourceShow.vue` **no usa ningún composable propio de "show"** — arma la config
inline con `useGetResourceConfig()` + los adapters (el título sale de `getResourceTitle`
de `utils/resourceTitles.ts`, que `useGetResourceConfig`/`useGetResourceCreateForm`/
`useResourceEdit` alimentan con `registerResourceTitle`), y pasa el `repository` +
`resourceId` a `<ShowView>` de nadota, que hace el fetch internamente:

```
ResourceShowWrapper.vue
  ├─ lee useResourceStore().info.components.show (custom override)
  └─ si no hay override → ResourceShow.vue
       ├─ repository = NadotaResourceRepository(resourceName)
       ├─ useGetResourceConfig(resourceName) → detailSections, detailCardWidth, mainCardCollapsible...
       ├─ fetchActions() manual → repository.getActions('detail')
       └─ showConfig: sectionsAdapter/fieldsAdapter (adaptResourceSectionsToShowSections /
          resourceFieldToShowField) + paginatedRelationsAdapter + crudActions (edit/delete/restore/forceDelete
          apuntan a rutas `resources.edit` / ejecutan repository.delete/restore/forceDelete directo —
          **no** a las rutas `resources.delete/restore/force-delete`, que están vacías)
       └─ <ShowView :repository :resource-id :config="showConfig" :api-actions @title-resolved>
```

## Flujo Create / Edit

Ambos reusan `<CreateView>` de nadota (Edit = Create en modo `update`, mismo
componente Vue). **No comparten composable** — `useResourceEdit` es una
implementación independiente de `useResourceCreate` (a pesar de que el docstring de
`useResourceEdit` dice "similar a useResourceCreate"):

| | Create | Edit |
|---|---|---|
| Composable | `useResourceCreate()` | `useResourceEdit()` |
| Fetch inicial | `useGetResourceCreateForm` → `GET .../resource/create` | query ad-hoc → `GET .../resource/{id}?action=update` |
| Adapter | `resourceToCreateConfig(resource, {})` | `resourceToCreateConfig(resource, {mode:'update'})` |
| Repository para `<CreateView>` | `{ store: repo.store }` | `{ store: (fd) => repo.update(id, fd) }` (update *envuelto* como store) |
| Submit exitoso | toast «Recurso creado exitosamente» y redirige a `resources.show` (o `returnUrl` de `useCreateContext` si vino de un flujo con contexto) | toast «Recurso actualizado exitosamente» y redirige a `resources.show` |
| Submit con error | `resourceSaveErrorMessage`: un 422 con `errors` ya quedó en cada campo y el toast dice «Revisa el campo marcado» | igual |

**El formulario se dibuja solo con lo que el servidor acaba de contestar** (`freshFormQuery`). Ninguno de
los dos guarda la respuesta al cerrar: con una copia, una carga que falla dejaba el formulario con los valores
de la visita anterior, y guardarlo deshacía un cambio más nuevo. Si la carga falla (`loadFailed`), en su lugar
sale `FormLoadFailedNotice` con «Regresar» y «Reintentar». Y una vez abierto **nada lo recarga** (ni volver la
señal, ni un `invalidateQueries`): recargar quita el formulario y con él lo que alguien estaba escribiendo.
Solo `refetch()` lo hace. Una pantalla de la app que use `useResourceEdit`/`useResourceCreate` con su propio
formulario tiene que mirar `loadFailed`.

## Endpoints consumidos (legacy `/nadota-api/{resource}/...`)

| Composable/repo | Método HTTP | Endpoint | Consumido por |
|---|---|---|---|
| `useGetResourceConfig` | GET | `/nadota-api/{r}/resource/config` | `useResourceIndex`, `ResourceShow.vue` (✅ el real) |
| `useGetInfoResource` | GET | `/nadota-api/{r}/resource/info` | `useResourceStore` (pinia, para `info.components.*`) |
| `useGetFieldsResource` | GET | `/nadota-api/{r}/fields` | sin consumidores vivos a 2026-10-01 (☠️ solo `useResourceIndexConfig`) |
| `useGetFiltersResource` | GET | `/nadota-api/{r}/resource/filters` | `adapters/filters` vía stores muertos (⚠️ efectivamente huérfano) |
| `useGetResourcePermissions` | GET | `/nadota-api/{r}/resource/{id}/permissions` | Show views de otros módulos (ver Integraciones) + `NadotaResourceRepository.getPermissions` |
| `ApiResourceRepository.index/show/create` | GET | `/nadota-api/{r}/resource[/{id}][/create]` | `NadotaResourceRepository` |
| `ApiResourceRepository.store/update` | POST | `/nadota-api/{r}/resource[/{id}]` (`_method=PUT` en update) | `NadotaResourceRepository` |
| `ApiResourceManagerRepository` | POST/DELETE | `.../restore`, `.../force`, delete | `useResourceIndexActions`, `NadotaResourceRepository` |
| `getActions`/`executeAction` | GET/POST | `.../resource/actions[/{key}]` | `ResourceShow.vue`, `ResourceIndexContent.vue` |
| `useResourceExport` | GET (blob) | `.../resource/export` | `ResourceIndexContent.vue` (si falla, el cuerpo del error se lee del Blob antes de `onExportError`: `utils/exportError.ts`; `exportData` relanza después de avisar, y la vista se queda con ese error). Sus propios errores (export deshabilitado, sin nombre de recurso, algo lanzado que no es un `Error`) salen traducidos: `nadota.exportNotEnabled`, `nadota.exportResourceNameRequired`, `nadota.exportFailed` |

## Integraciones cruzadas — el uso más importante NO es `/resources/:name`

Casi una decena de módulos con **Show views a medida** (rutas y layouts propios,
no montan `ResourceShow.vue`) reusan dos piezas de este módulo en vez de
reimplementarlas: `useGetResourcePermissions` (permisos+URLs por id) y
`NadotaResourceRepository` (repository adapter para delete/restore/forceDelete).
Confirmado en: `customers/CustomerShow.vue`, `visitors/VisitorShow.vue`,
`plans/PlanShow.vue`, `landlords/LandlordShow.vue`, `subscriptions/SubscriptionShow.vue`,
`students/StudentShow.vue`, `members/MemberShow.vue`, `properties/PropertyShow.vue`,
`teams/TeamShow.vue`, `families/FamilyShow.vue`, `orders/OrderShow.vue` (solo permisos). También lo referencia el JSDoc de
`nadota/views/ShowView/composables/useApiActions.ts`.
`items/ItemShow.vue` va un paso más allá y monta directamente `ResourceShow.vue` en
lugar de tener su propio layout.

`nadota/views/ShowView/composables/useShowPaginatedRelation.ts` importa
`convertResourceFiltersToDynamicFiltersConfig` de `adapters/filters` — es decir,
nadota (el motor) depende de un adapter de `resources` (el consumidor) para
relaciones paginadas con filtros. Dependencia invertida a tener en cuenta si algún
día se separan/paquetizan.

## Gotchas

- **`ResourceDelete.vue`, `ResourceForceDelete.vue`, `ResourceRestore.vue` están
  completamente vacíos** (`<script setup>` y `<template>` sin contenido). Sus rutas
  (`resources.delete`, `.force.delete`, `.restore`) siguen registradas en el router
  y son alcanzables navegando directo a la URL, pero renderizan nada. El delete/
  restore/forceDelete real ocurre **inline** vía `crudActions` de `<ShowView>`
  (confirm dialog + llamada directa al repository) o como row action en el Index —
  nunca navegando a esas 3 rutas. Si necesitás tocar ese flujo, es en `ResourceShow.vue`
  (`crudActions`) o `useResourceIndexActions.ts`, no en esos 3 archivos.

- **Dos migraciones incompletas dejaron varias piezas muertas.** Legacy→nadota
  (`MIGRATION_TO_NADOTA.md`, se borró en 4e6af49) dejó 3 stores sin consumidores (borradas el
  2026-11-10, con `composables/show-view/`, `useGetResource`, `useGetResourceShow`, los enums
  `FieldEnum`/`ActionEnum`, `FieldButtonRefresh.vue` y los loaders `LoaderEdit`/`LoaderIndexSimple`). Luego, dentro de ya "vivir en nadota", una
  segunda migración de "config separado" (`useGetInfoResource`+`useGetFieldsResource`+
  `useGetFiltersResource`, 3 requests) a "config unificado" (`useGetResourceConfig`,
  1 request) dejó muertos `useResourceIndexConfig`, `useResourceIndexFilters`,
  `useGetFieldsResource`.
  Antes de reusar cualquier composable de este módulo, **verificá que algo fuera de
  su propio archivo lo importe** — la tasa de código muerto acá es alta y varios
  tienen JSDoc con `@example` que los hace parecer la opción recomendada.

- **`components.update` no `components.edit`**: `ResourceEditWrapper.vue` lee
  `info.value?.components?.update` (y compara contra el sentinel `'ResourceUpdate'`,
  no `'ResourceEdit'`). Ver el mismo gotcha ya documentado en
  [nadota/README.md](../nadota/README.md) — la inconsistencia de nombres vive del
  lado de `resources`, no de `nadota`.

- **`resourceActionAdapter.ts` está mitad vivo**: `apiActionsToTableActions`/
  `apiActionsToBulkActions` se **importan** en `useResourceIndex.ts` pero nunca se
  invocan (las API actions del index se pasan crudas via prop `api-actions` y
  `ResourceIndexContent.vue` las traduce a mano). `apiActionToShowAction`/
  `apiActionsToShowActions`/`getStandaloneActions` no tienen consumidores en
  absoluto — `nadota/views/ShowView/ShowView.vue` tiene su **propia** función
  privada `apiActionToShowAction` (mismo nombre, implementación separada) en lugar
  de importar la de este adapter.

- **Dos maneras de traer "fields" y ninguna gana del todo**: `useGetFieldsResource`
  (`GET /fields`, dead) vs `indexFields` que sale de `useGetResourceConfig`
  (`GET /resource/config`, live). Si ves un PR que agrega uso de `/fields` standalone,
  probablemente debería usar el config unificado en su lugar.

- **El sistema de tipos de campo vivo es `FieldType` de `nadota`** (ver
  [nadota/README.md](../nadota/README.md)).

- **Filtros del Index van por dos caminos según qué composable armó el config**:
  si algún día revivís `useResourceIndexConfig`/`useResourceIndexFilters` por error,
  notá que usan `useGetFiltersResource` (endpoint separado `/resource/filters`)
  mientras que el camino vivo (`useResourceIndex`) saca `filters` del `/resource/config`
  unificado — son la misma forma de dato (`ResourceFilter[]`) pero por endpoints
  distintos, no mezclar.
