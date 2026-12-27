> Copia del mapa del módulo del panel de MarketAid (`docs/modules/nadota/README.md`, rama
> `feat/nadota-unificar`, f2f31bb9) al sacar el paquete, el 2026-12-09. Las rutas `src/modules/nadota/` y
> `src/modules/resources/` de aquí son `frontend/src/nadota/` y `frontend/src/resources/` de este repo; lo
> que dice de `src/plugins/nadota.ts` es de la app anfitriona. Lo nuevo del paquete (instalación, UI
> propia, `uploadImage`, la frontera sin excepción para `nadota/ui`) está en `../README.md`, que manda.

# Módulo `nadota` — Core CRUD/schema engine

Motor genérico que renderiza pantallas CRUD para los recursos backend-driven (`/resources/:resourceName`,
ver módulo `resources`) a partir de config que manda el API (`/nadota-api/{resource}/resource/info`,
`/resource/fields`). Cubre index (tabla + filtros + paginación), show (detalle + relaciones) y
create/edit (form), todo dirigido por un motor de "fields" schema-driven. **No tiene rutas propias**
— lo monta el módulo `resources` (`ResourceIndexWrapper`/`ResourceShowWrapper`/`ResourceCreateWrapper`/
`ResourceEditWrapper.vue`), que resuelve overrides custom por resource (ver §Custom component override).

> Es de los módulos más grandes del repo. Este doc es un mapa de orientación, no un
> catálogo archivo por archivo — para el detalle fino de una pieza, seguí los `README.md` internos
> que se referencian abajo **con cautela: varios están desactualizados o son directamente ficción**
> (marcado explícitamente en cada sección).

## Folder map

```
nadota/
├── composables/
│   ├── useAttachment · useFieldAttachment · useCreateContext · useDependencies · useFieldValue  # sueltos, ver §Composables sueltos
│   ├── crud/              # useIndex/useShow/useStore/useUpdate/useDelete/useCustomAction/useCustomQuery/useAll/useValidationErrors
│   └── utilities/         # useSort, usePagination (singleton global por key — ver Gotchas) + copias de la app (useUserPreferences, useNotify, useNadotaDates, useObjectToFormData)
├── fields/                # motor de fields: form/ index/ show/ — un componente Field{Tipo}.vue por FieldType × modo
├── views/
│   ├── IndexView/         # tabla + filtros + paginación + acciones bulk/row
│   ├── ShowView/          # detalle + relaciones + acciones CRUD auto-generadas
│   └── CreateView/        # form — TAMBIÉN cubre edit (no existe EditView)
├── filters/                # v1 "Dynamic Filters" — congelado, ver §Filters v1
├── hooks/                  # useFieldLoader.ts — el resto del README.md interno es ficción (ver Gotchas)
├── interfaces/             # BaseRepository, ApiResponses, FieldProps, responses/ResourceResponse (dead, ver Gotchas)
├── types/                  # FieldType, FieldMode, IndexViewConfig, CreateViewConfig, ShowViewConfig, ActionTypes, RelationTypes, FieldDependencies
├── loaders/                # LoaderShow.vue (pantalla de carga full-screen)
├── services/               # AttachmentService.ts (usado solo por useAttachment)
├── utils/                  # errorHandler (muy usado) · sanitizeHtml · dateParser · formErrorHandler (solo re-exportado, ver Gotchas)
├── components/             # RefreshButton · ErrorAlert · export/ExportDialog · pagination/PaginationApp
├── runtime/                # createNadota, accesores (nadotaHttp, nadotaT…), errores de dominio — §El contrato con la app
├── registry/               # resolvedor de piezas custom sobre el mapa que pasa la app
├── ui/                     # reexporta la UI de la app: único punto de cambio — §UI
├── locales/                # textos del motor (los fusiona createNadota)
├── __tests__/boundary.spec.ts  # nadota/resources no importan la app
└── index.ts                # barrel público
```

## CRUD composables (`composables/crud/`)

| Composable | Wraps | Params clave | Invalida / query key |
|---|---|---|---|
| `useIndex<T>` | `useQuery` | `repository` (necesita `index`+`queryKey`), `params`, `paginationKey`, `paginationOptions`, `persistScope` | `[...repo.queryKey(), 'index', params]`. Si hay `paginationKey` (o `repo.modelKey()`), auto-wire con `usePagination`: inyecta `page`/`perPage` en params y empuja el `meta` de la respuesta al store compartido. |
| `useShow<T>` | `useQuery` | `resourceId`, `repository` (`show`+`queryKey`), `params` | `[...repo.queryKey(), 'show', id, params]`. **Lanza síncronamente en el `queryFn` si `id` es null/undefined** — el caller debe gatear con `queryOptions.enabled`, no queda "disabled" solo. |
| `useStore<T, CreateDTO>` | `useMutation` | `repository` (`store`+`queryKey`), `prepare`, `invalidateOnSuccess` (default `true`), `additionalInvalidateKeys`, `errorHandler` | Invalida `[...base,'index']` + `[...base,'all']` + extras. |
| `useUpdate<T, UpdateDTO>` | `useMutation` | mutate recibe `{id, data}` | Invalida `index`, `all`, `['show', id]` + extras. |
| `useDelete<T>` | `useMutation` | mutate recibe `id`; `removeFromCache` (default `false`) | Invalida (o `removeQueries` si `removeFromCache`) `['show', id]` + `index`/`all` + extras. |
| `useCustomAction<TRepo,TData,TVars>` | `useMutation` | `repository`, `actionFn(repo, vars)`, `invalidateQueries` (array o fn) | **Sin invalidación automática** — el caller debe pasar `invalidateQueries` a mano. Escape hatch para métodos no-CRUD del repo (`approve`, `submit`, etc.). |
| `useCustomQuery<TRepo,TData,TParams>` | `useQuery` | `repository`, `queryFn(repo, params)`, `queryKeySuffix` (default `'custom-query'`) | Análogo GET de `useCustomAction`. |
| `useAll<T>` | `useQuery` | `repository` (`all`+`queryKey`), `params` | `select` desenrolla `.data.data` (array completo, sin paginar — para dropdowns). |
| `useValidationErrors` | (helper reactivo, no query/mutation) | `showToast`, `onServerError/onClientError/onNetworkError` | Parsea 422 de Laravel vía `handleApiError`; su `errorHandler` se pasa directo a `useStore`/`useUpdate`. |

### Contrato de repositorio (`interfaces/BaseRepository.ts`)

`BaseRepository<T, CreateDTO, UpdateDTO>` — en el tipo, **todo opcional excepto `modelKey`**; en
runtime, **`queryKey()` se llama sin guardas en todos los composables** (un repo que solo cumpla el
tipo TS sin `queryKey` explota al usarse). Los composables narrowean con `Required<Pick<...>>` por
método, así que un repo solo necesita el método puntual + `queryKey` para calzar con un composable
dado.

**La conformidad real es inconsistente** — no asumas que "es CRUD" implica "usa nadota":

| Módulo | Conforma al contrato | Usa `crud/` composables |
|---|---|---|
| `purchase-orders` | ✅ clase con `queryKey()`/`modelKey()` | ✅ (`useIndex`/`useShow`) |
| `events` | ❌ objeto literal, sin `queryKey`/`modelKey`, usa `destroy` no `delete` | ❌ (hand-rolled `useMutation` + invalidación manual) |
| `inventory` | ❌ objeto literal, cero métodos con nombre CRUD | ❌ (composables 100% custom) |

Grepeá `from '@/modules/nadota/composables/crud'` en el módulo antes de asumir que usa este motor.

### `composables/utilities/`

- **`usePagination(key, options?)`** — **singleton global** (`Map` module-level fuera de la
  función) keyed por string. `useIndex` instancia una con `modelKey()`/`paginationKey`; `PaginationApp.vue`
  (`components/pagination/`) es el lado UI — toma `masterKey`, llama `usePagination` de nuevo con la
  misma key y pinta botones/select llamando `setPage`/`setPerPage`. **Sin props/events entre
  ambos** — dos componentes en cualquier parte del árbol con la misma key comparten estado
  (colisión si dos repos devuelven el mismo `modelKey()`).
- **`useSort<T>`** — helper de `sortBy`/`sortOrder` para mezclar en los `params` de `useIndex`; no
  está wireado a paginación ni a queryKey.

## Fields engine (`fields/`, `hooks/useFieldLoader.ts`, `types/FieldType.ts`)

Sin registry centralizado: `FieldType` (enum, ~37 valores) + `FieldMode` (`INDEX`/`SHOW`/`FORM`/`FILTER`)
en `types/FieldType.ts`. `hooks/useFieldLoader.ts` mapea cada `FieldType` → nombre de componente
(`FieldType.TEXT → 'FieldText'`) y resuelve por `import.meta.glob('../fields/{index,show,form,filter}/*.vue')`
con `defineAsyncComponent` (cache + fallback + timeout 3s). `loadField(type, mode)` se llama desde
`IndexTableRow`, `ShowField`, `CreateView`, y recursivamente desde fields de relación (`FieldHasMany`, etc.)

| Categoría | Tipos | form | index | show |
|---|---|---|---|---|
| Texto/misc | Text, Textarea, Email, Url, Password, Hidden, Html, RichText, Code, Color, Json, Array, KeyValue, Status, Signature | ✓ | ✓ | ✓ |
| Numérico/fecha/bool | Number, Currency, Percentage, Date, Time, Datetime, Boolean, Toggle, Checkbox, CheckboxList | ✓ | ✓ | ✓ |
| Selección | Select, SelectMultiple, Radio | ✓ | ✓ | ✓ |
| Archivos | File, Image | ✓ | ✓ | ✓ |
| BelongsTo, BelongsToMany, MorphTo | ✓ | ✓ | ✓ |
| HasOne, Exists, HasMany, HasManyThrough, MorphMany, MorphToMany, MorphedByMany | **sin form** (read-only) | ✓ | ✓ |
| Dynamic | ✓ | ✓ | ✓ |
| Custom / CustomComponent | solo form (`FieldCustom`/`FieldCustomComponent`, no equivalentes) | ✗ | show sí (impl. independiente, no relacionada al form) |

El backend manda `ResourceField` crudo (`resources/interfaces/ResourceField.ts`); los adapters
`resources/adapters/{resourceToShowConfig,resourceToCreateConfig,resourceFieldAdapter}.ts` lo
convierten al `FieldConfig`/`ShowFieldConfig` de nadota, resolviendo `FieldType` con prioridad:
`props.isCustomField` → nombre de `component` → `relationType` → `type` string → fallback `TEXT`.

## Views (`views/`)

Componentes **genéricos, sin conocimiento de "resource"** — reciben `repository`+`config` (y
`resourceId` en Show/Create) por props; quien sabe de rutas/`/resource/info` es el módulo `resources`
un nivel arriba (`ResourceIndexContent`/`ResourceShow`/`ResourceCreate` construyen esos props vía
`useResourceIndex`/`useGetResourceConfig`/`NadotaResourceRepository`, que llaman
`GET /nadota-api/{resourceName}/resource/info` + `/resource/fields`).

- **`IndexView.vue`**: `useIndex` + `useIndexSort`/`useIndexSelection`/`useIndexActions`/`useIndexPolling`
  + `usePagination`. Filtros dinámicos viven en su hijo `IndexTableHeader.vue`, que monta `FiltersWrapper`
  de `nadota/filters` (ver §Filters v1) — **no** el motor de fields.
  - Slot **`header-actions`**: lo que el consumidor quiera al final de la barra de búsqueda/filtros
    (resources pone ahí «Crear»). Exportar y «Registros» (eliminados) van en un ⋮ de la barra; si el
    filtro de eliminados no es el default, se ve un chip con ✕ para volver a «Activos».
  - La card de la tabla mide lo que su contenido y se encoge con `min-h-0`; el scrollport es el
    contenedor del propio `<Table>` (por eso el `thead` sticky pega). Fondos sólidos para las celdas
    sticky (thead y columna ⋮) y la sombra de «hay columnas debajo» viven en
    `IndexView/components/stickyEdge.ts` (`data-overflow-right` en el contenedor, lo calcula IndexView).
- **`ShowView.vue`**: `useShow` + `useShowActions` + `useShowCrudActions` (auto-genera edit/delete/
  restore/forceDelete desde el repo) + `useDependencies` (visibilidad condicional). Renderiza campos
  vía `ShowSection`/`ShowField` → `useFieldLoader({defaultMode: SHOW})`. Piezas extra en
  `ShowView/composables/` y `ShowView/components/`:
  - **`ShowActionEvents.vue`** — historial de cambios del registro (action events), montado desde
    `ShowView.vue`; usa `useActionEventsInfinite` (scroll/"cargar más" sobre la URL de eventos) y
    `actionEventDetail.ts` (normaliza el detalle antes/después y el actor; `action_events` lo escriben
    dos fuentes con nombres de acción distintos, el helper lo reconcilia). Tiene tests en `__tests__/`.
    Pinta una línea de tiempo con `ActionEventItem.vue`; antes de pintar, `isHiddenActionEvent` quita
    las filas de auditoría que fallaron al guardarse (bug de nadota hasta mayo 2026: la edición sí se
    hizo) y las ediciones solo de `remember_token`/timestamps, y `dedupeActionEvents` junta las parejas
    `Updated`/`update` de una misma edición. Prop `fieldLabels` (columna → etiqueta; ShowView la arma
    con sus campos) para no mostrar `branch_office_id`.
    **Quién hizo el cambio** (`getActionEventActor` en `actionEventDetail.ts` → `{kind, name, email,
    process}`): `user` si el evento trae `user.id`; `actor` si no hay usuario y `fields.actor` trae
    `{type, id}` (un cliente de la app de clientes: se pinta `Family #123`, sin nombre); y `system` en
    lo demás. Desde 2026-12 el backend manda en los cambios del sistema `fields.actor = {type:
    'system', process}` (job, comando o ruta del webhook): `process` llega con la clase completa
    (`App\Jobs\ProcessSubscriptionPayment`) y `ActionEventItem` pinta solo el último segmento en la
    línea de fecha, con la clase entera en el `title` (también en el del nombre). Sin `process` queda
    «Sistema» a secas. Ojo: `actor.type === 'system'` nunca cae en `actor` aunque traiga `id`.
    La ficha propia del evento (`action-events`) **no** nombra el proceso: sigue en «Sistema».
  - **`ShowHeader.vue`** — solo acciones: «Editar» (`id: 'edit'`) como botón y el resto + refrescar en un
    ⋮. El título vive en el breadcrumb (`ResourceShow` le pone el `title` del registro o, si el backend
    manda el del recurso, `resources/utils/recordFallbackTitle.ts`).
  - El card principal solo se pliega (`mainCardCollapsible` del backend) si hay algo debajo:
    relaciones paginadas, custom components `below` o `config.hasContentBelow` (lo pasa una ficha
    propia que pinta cosas debajo, p. ej. `ItemShow` → `ResourceShow has-content-below`).
  - Los alerts `info` de un campo van dentro del ⓘ de la etiqueta (`ShowField`); en el formulario se
    ven abiertos como texto gris (`CreateFormField`). `warning`/`error`/`success` siguen en recuadro.
  - **`useActionEvents`** — variante paginada (`useQuery` + `usePagination`) del mismo listado.
  - **`useApiActions`** — acciones definidas por el API (fetch por contexto + ejecución + manejo de
    la respuesta); exportado desde `ShowView/index.ts`.
  - **`useShowPaginatedRelation`** — relaciones paginadas, consumido por `ShowPaginatedRelation.vue`
    (el que monta `FiltersWrapper`).
- **`CreateView.vue`**: `useCreateForm`/`useCreateSubmit` + `useDependencies`; campos vía
  `useFieldLoader({defaultMode: FORM})`. **No existe `EditView.vue`** — infiere create-vs-update
  por `mode`/presencia de `resourceId` y se reusa a sí mismo. `CreateView/composables/filterComponentField.ts`
  filtra los handlers nativos (`onInput`/`onChange`/`onUpdate:modelValue`) del `componentField` de
  vee-validate antes de pasarlo a los fields de `fields/form/` (evitan que un `change` nativo
  sobrescriba el valor real, p. ej. la etiqueta del buscador de `FieldBelongsTo` en vez del id).
  - Envío inválido → `focusFirstError` (2º arg de `handleSubmit`): scroll + foco al primer
    `[aria-invalid="true"]` y toast `nadota.formHasErrors`. Los mensajes salen de
    `src/plugins/zod.ts` (registrado en `main.ts`; textos en `locales/*/zod-*.json`).
  - Un placeholder igual a la etiqueta se descarta y el control recibe una copia del field sin
    `placeholder` (slot `field` de `CreateFormField`): si no, los controles caen a la clave cruda.
    El prop `placeholder` que reciben los `fields/form/*` **ya viene traducido**: úsalo antes de su
    texto por defecto (`placeholder || t('nadota.common.selectOption')`) y no lo pases otra vez por
    `t()` (un `@` o `{` en el texto rompe el compilador de vue-i18n). La ayuda (`helpText`) y el
    `alert` los pinta solo `CreateFormField`; un field no debe repetirlos. La ayuda va **abierta**
    como texto gris bajo el control (`FormDescription`, entra al `aria-describedby`), no en un
    tooltip: el ⓘ con hover no se veía en táctil ni con teclado (2026-11-08).
  - Un custom component sin nada que pedir se marca con `data-form-field-empty` en su raíz y
    `CreateFormField` esconde etiqueta y todo (`has-[[data-form-field-empty]]:hidden`), p. ej.
    `CustomFieldsForm` sin campos.
  - Las acciones de crear/editar (barra fija «Regresar · Guardar») las pone `resources/views/Resource{Create,Edit}.vue`.

### Composables sueltos (`composables/`)

| Composable | Para qué |
|---|---|
| `useAttachment` | attach/detach de relaciones (usa `services/AttachmentService.ts`) |
| `useFieldAttachment` | wrapper de `useAttachment` para fields de relación no paginados (`FieldBelongsToMany`, `FieldHasMany`) |
| `useCreateContext` | prefill/lock/returnUrl al navegar a create desde una relación, vía query params |
| `useDependencies` | visibilidad condicional de campos (`FieldDependencies`), usado por Show y Create |
| `useFieldValue` | extrae el valor de un field desde un item (`field.value` → `item[key]` → legacy `attributes`) |

## El contrato con la app: `createNadota` (fase 1)

nadota (y `resources/`, su capa de pegamento) va camino a un paquete compartido con schoolaid-frontend.
Desde la fase 1 (2026-11-10) **no importan nada de la app**: lo que necesitan entra por un solo
contrato, `createNadota(config)`, que la app arma en **`src/plugins/nadota.ts`** (`installNadota(app)`,
llamado desde `main.ts` después de instalar i18n). Diseño:
`docs/superpowers/specs/2026-11-08-nadota-fase1-contrato-design.md`.

| Clave | Para qué | Si no se pasa | En marketaid |
|---|---|---|---|
| `http` (obligatoria) | cliente HTTP con la forma de `services/Api` (`get/post/put/patch/delete/getBlob`) | — | `() => Api` (el legacy de siempre) |
| `i18n` (obligatoria) | la instancia de vue-i18n; nadota le suma sus textos | — | `plugins/i18n` |
| `timezone` | zona en que el API guarda los DateTime: nadota lee la hora de pared en ella y envía en UTC | la del navegador | `MARKET_TIMEZONE` (`helpers/marketTimezone`, America/Guatemala: la del API; no la del navegador) |
| `components` | mapa de piezas custom de la app, perezoso | `{}` | `() => import('./nadota.components')` |
| `showFields` | fields del detalle por nombre (`->component('<Nombre>')`) → su `.vue` | `{}` | `FieldCustomRegistrationRequestData` |
| `resourceViews` | vistas propias por recurso que el backend no declara: `{ [resourceName]: { show?, update? } }` (cargas perezosas) | `{}` | `newsletter(s)` → `NewsletterShow`/`NewsletterEdit` (adjuntos) |
| `errors.handlers` | errores de dominio (abajo) | `[]` | `cashRegisterErrorHandler` («Abrir turno») |
| `errors.report` | reporta 5xx de guardar/cargar y devuelve una referencia | nada | — (schoolaid: Sentry) |
| `layout` | envoltorio de las pantallas de resources | un `div` | `MainLayout` |
| `usePageTitle` | pone el título del registro | no hace nada | `useBreadcrumbTitle` |
| `onSaved` | `(record, { resourceName, operation })` después de crear/editar (`ResourceCreate`/`ResourceEdit`) o restaurar (listado y ficha) un registro, con el registro de la respuesta (`null` si no vino). No se espera; si falla solo va a consola | nada | — (no lo usa todavía) |
| `restoreConfirmText` | `{ [resourceName]: () => texto }`: la confirmación de restaurar de ese recurso, en listado y ficha, cuando el genérico («volverá a estar activo») no es verdad | el genérico | — (schoolaid: paradas y rutas) |

**Runtime** (`runtime/`): la config vive en un singleton de módulo porque mucho código corre fuera de
`setup` (errorHandler, repositorios, adapters). Accesores: `nadotaHttp()`, `nadotaI18n()`, `nadotaT()`,
`nadotaLocale()`, `nadotaTimezone()`, `nadotaShowFields()`, `nadotaComponents()`, `nadotaLayout()`,
`nadotaUsePageTitle()`, `notifyNadotaSaved()`, `nadotaRestoreConfirmText()`; en componentes, `useNadota()`. Usarlo sin configurar falla con «nadota sin
configurar». En tests: `configureNadotaForTest(overrides)` de `runtime/testing` (i18n real en `es`,
`http` que falla si nadie lo pasa).

### Errores de dominio y errores inesperados

Un handler es `(error, { statusCode, body, origin }) => { handled: true } | { toast } | undefined`:
`handled` = ya avisó él (nadota no muestra nada); `toast` = nadota avisa como siempre con esas opciones
extra; `undefined` = no le toca. `origin` dice qué hacía nadota: `create`/`update`/`delete` (`useStore`,
`useUpdate`, `useDelete` cuando el llamador activa `errorHandler`; crear/editar un recurso; borrar,
restaurar y borrar definitivo), `action` (acciones de listado, ficha y API), `update` (adjuntar/separar),
`query` (historial y export) u `other` (`handleApiError` sin `origin`). Todos esos caminos pasan por
`resolveErrorHandling` (`runtime/errors.ts`). `reportServerError(error, 'save' | 'load')` y
`serverErrorText(report)` (reexportados por `utils/errorHandler`) muestran «Error del servidor.
Referencia: …» en crear/editar cuando la app pasa `report`; marketaid no lo pasa. Sin respuesta del
servidor (red, CORS, timeout), `handleApiError` avisa con `nadota.connectionError` («Error de conexión» /
«Connection error») y un `onNetworkError` del llamador recibe ese mismo texto, nunca el de axios
(«Network Error», en inglés fijo; hasta 2.1.6 lo recibía si venía; hasta 2.1.5, «Error de conexión» fijo).

**Acciones que fallan** (`utils/actionError.ts`): el aviso lleva el `message` de la respuesta con
cualquier código (403, 404, 422 sin `errors`, **también 500**: `ActionController::execute()` responde un
genérico traducido y la excepción solo con `app.debug`); sin `message` (red, timeout, sin JSON), el texto
de axios. Un 422 con `errors` va campo por campo. `notifyActionFailure(error, title, fallback)` pasa antes
por `resolveErrorHandling(…, 'action')`; lo usan `useApiActions` y `useShowActions`. El `catch` de los
dialogs de acción de `ShowView`/`IndexView` es `apiActionDialogFailure` (`utils/apiActionFailure.ts`):
devuelve los errores por campo de un 422 con `errors` (con la etiqueta del field) o avisa y devuelve
`null`; el dialog sigue abierto. Una acción del API sin dialog desde una fila del índice avisa con
`notifyApiActionRowFailure` (en lote no: avisa `runBulkAction`) y relanza. El lote de `useIndexActions` usa
`actionErrorMessage` (reemplaza su «Ejecutando…» por id). El título de los avisos de `useShowActions` y
`useIndexActions` es `nadota.errorIn` («Error en {action}»). Los errores de CRUD siguen sin mostrar el texto
de un 5xx (`resourceErrorMessage.ts`, `apiErrorDetail`).

### Cuánto dura un aviso

La regla vive en `utils/noticeOptions.ts`; un aviso nuevo pasa por ahí, no pone su propia `duration`:

- **Lo que se pidió y no se pudo** (`showRefusal`: `Action::danger`, una acción, guardar, borrar,
  restaurar, adjuntar, exportar o `handleApiError` que fallan, con o sin respuesta) se queda hasta que lo
  cierren, con su botón. El mismo texto repetido es un solo aviso, y vuelve al frente:
  actualizado en su lugar, detrás de tres más nuevos, quien reintenta no vería nada.
- **Un aviso largo**, de cualquier tipo (`noticeOptions`, más de `LONG_NOTICE_LENGTH` = 80 caracteres entre
  título y descripción), también se queda. `useNotify` ya lo aplica.
- **El resto** se va solo: éxitos cortos, validaciones del navegador y «Revisa el campo marcado» (el motivo
  está en el campo).

Una `duration` de quien llama, o del `toast` de un handler de error de la app, manda. Un aviso que
reemplaza a otro (el «Ejecutando…» de una acción en lote) pide su `id` a `freshNoticeId`, que cierra el
anterior; no se reusa un `id` de una vez a otra: vue-sonner lo dejaría en su lugar y con las opciones viejas.
Con un dialog abierto, el aviso se puede cerrar sin que se cierre el dialog (`isOnNotice`); un dialog propio
de la app que no use los de `nadota/ui` necesita la misma guarda en `@pointer-down-outside`.

### Piezas custom: dónde van y cómo las encuentra nadota

| Pieza | Dónde vive | Cómo la pide el backend |
|---|---|---|
| Vista custom de un recurso (index/show/create/update) | `src/modules/<módulo>/views/` | `components.{index,show,create,update}` de `/resource/info` |
| Componente custom (field de form/detalle, form de acción, bloque de ficha) | `src/modules/<módulo>/components/` | `componentPath` / `props.componentPath` |
| Field del detalle con nombre propio | `src/modules/<módulo>/components/` + entrada en `showFields` | `->component('<Nombre>')` |
| Pieza de toda la app | `src/components/` | igual que arriba |

**Nada custom vive en `nadota/` ni en `resources/`.** La app pasa un solo mapa
(`src/plugins/nadota.components.ts`: `import.meta.glob` de `views/`, `components/` y `fields/` de cada
módulo y de `src/components/`, sin nadota ni resources; va en su propio chunk) y
`registry/customComponents.ts` lo resuelve con las reglas que tenía cada consumidor (ver la sección
siguiente). Un glob que busque en la app dentro de nadota/resources rompe la frontera.

### UI: `nadota/ui`

`ui/<pieza>.ts` reexporta el shadcn-vue de la app (29 piezas + `CardApp`). Es el **único** lugar de
nadota que importa `shared/components/ui`; el resto importa `@/modules/nadota/ui/<pieza>`. Al salir a
paquete se llena con copias propias, y una app puede apuntarlo a las suyas.
La app anfitriona tiene que definir los tokens de tema que usan las clases de nadota/resources:
`background`, `foreground`, `card`, `popover`, `primary`(`-foreground`, `-ink`), `secondary`(`-foreground`),
`muted`(`-foreground`), `accent`(`-foreground`), `destructive`(`-ink`), `success`(`-ink`), `warning`(`-ink`),
`info`(`-ink`), `border`, `input`, `chart-2`.

### Copias de la app dentro de nadota

Puras, para no importar la app. **Si se cambia una, cambiar la otra:**
`composables/utilities/useUserPreferences` (mismas claves `schoolaid:prefs:<scope>:<tipo>[:<sub>]`),
`useNotify` (mismas duraciones que `useSonner`, salvo un texto largo, que se queda), `useNadotaDates` + `utils/dateFormat` (misma salida que
`stores/app/timezone`; lo compara `stores/__tests__/timezoneNadotaParity.spec.ts`), `utils/cn` y
`useObjectToFormData`.

### Textos del motor vs. de la app

- **Del motor** (viajan con nadota): `nadota/locales/{en,es}/{nadota-utils,nadota-common,engine}.json` y
  `resources/locales/{en,es}/resources.json`. `createNadota` los fusiona en el i18n de la app. `engine.json`
  trae `nadota.common.*` (copias de las `common.*` que usaba nadota, mismo texto) y los de error del
  servidor. Antes vivían en `src/locales/` (`nadota-utils-*`, `nadota-common-*`, `resources-*`).
- **De la app**: `src/locales/<l>/nadota-<l>.json` (textos de recursos concretos: `cycleResource.*`…) y
  `nadota-menu-<l>.json`. El nombre engaña; no son del motor.

### La frontera, vigilada

`__tests__/boundary.spec.ts` falla si algo de nadota/resources importa la app (por `@/`, `@components` o
un relativo que se escapa) o si un `import.meta.glob` busca en la app; la regla `nadota/boundary` de
`eslint.config.ts` (en `error`) avisa en el editor. Para portar código que importe la app (p. ej. de la
copia de schoolaid): `node scripts/nadota-boundary-codemod.mjs --scope core|fields --transforms
http,i18n,ui,cn,prefs,formdata,notify,dates,keys [--dry]` (re-ejecutable; `--stdin` lo aplica a un texto).

## Custom component override — vive en `resources/`, no en `nadota`

Las views de nadota no saben nada de esto. El mecanismo está en
`resources/views/Resource{Index,Show,Create,Edit}Wrapper.vue`, cada uno resolviendo un override
distinto del `ResourceInfo.components` (`GET /resource/info`) con `resolveCustomComponent` de
`registry/customComponents.ts`, sobre el mapa que pasa la app. Cada uno conserva las reglas de antes de
la fase 1 (rarezas incluidas; se documentan, no se corrigen):

| Consumidor | Key / origen | Se salta | Busca en | Respaldo solo por nombre |
|---|---|---|---|---|
| `ResourceIndexWrapper` | `components.index` | `'ResourceIndex'` | `modules/*/{views,components}/*.vue` (un nivel) | **no** |
| `ResourceShowWrapper` | `components.show` | `'ResourceShow'` | `modules/*/views/*Show*.vue` + `modules/*/components/**` | sí |
| `ResourceCreateWrapper` | `components.create` | `'ResourceCreate'` o path sin `/` inicial | `modules/*/views/*Create*.vue` + `components/**` | sí |
| `ResourceEditWrapper` | **`components.update`** (no `.edit`) | `'ResourceUpdate'` o path sin `/` | `modules/*/views/*{Edit,Update,Create}*.vue` + `components/**` | sí |
| `FieldCustom` / `FieldCustomComponent` | `componentPath` del field | — | `modules/**/{views,components,fields}/**` + `src/components/**`, path exacto (`@/` → `/src/`) | no |
| `Index/ShowActionFormDialog` | `component` de la acción | — | `modules/**/components/**`, path exacto (sin convertir `@/`) | no |

**Vistas propias de la app (`resourceViews`, 2026-11-27).** Si el backend manda la vista genérica
(`ResourceShow`/`ResourceUpdate`, o nada), `ResourceShowWrapper` y `ResourceEditWrapper` montan la que la
app registre para ese `resourceName` en `createNadota({ resourceViews })`; un override del backend sigue
ganando. Los dos wrappers vuelven a resolver al cambiar de recurso aunque `info.components` no cambie.
`ResourceEdit` tiene el slot `below-form` (dentro de la columna, sobre la barra «Regresar · Guardar»)
para que una vista propia sume algo bajo el formulario sin copiarlo; para la ficha basta envolver
`ResourceShow` (como `ItemShowLegacy`). Ejemplo: `newsletters/views/Newsletter{Show,Edit}.vue`.

El respaldo por nombre es lo que hace que `ActionEventShow` (el backend todavía lo pide en
`/src/modules/nadota/views/`) se encuentre en `action-events/views/`. Ejemplo real del mecanismo:
`purchase-order` declara un `components.create` que resuelve a `PurchaseOrderForm.vue` (ver
`docs/modules/purchase-orders/README.md`).

## Filters v1 (`filters/`) — congelado

Export principal `DynamicFilters.vue` (409 líneas, chrome completo con dropdown/mobile/apply-mode).
**Cero uso real de `<DynamicFilters>` en el repo** — los únicos matches de grep son genéricos de
TypeScript (`MaybeRefOrGetter<DynamicFiltersConfig...>`) y comentarios JSDoc, no template. Lo que
realmente se monta en producción es el sub-componente **`FiltersWrapper`** (mismo barrel, sin el
chrome de dropdown/botones):

| Consumidor real | Rol |
|---|---|
| `views/IndexView/components/IndexTableHeader.vue` | Filtros del listado genérico de recursos |
| `views/ShowView/components/ShowPaginatedRelation.vue` | Filtros de relaciones paginadas en Show |

Config: `resources/adapters/filters/useResourceFiltersAdapter.ts` convierte `ResourceFilter[]` (API)
→ `DynamicFiltersConfig` (`{fields: FilterFieldConfig[], applyMode?, debounceTime?, ...}`, ~17 tipos
de field). Es el **v1** que [`docs/modules/filters/README.md`](../filters/README.md) (v2, fuera de
nadota) reemplaza para vistas nuevas — nadota se queda con este por ahora (decisión pendiente).

## Subcarpetas menores

| Carpeta | Qué es | Nota |
|---|---|---|
| `interfaces/` | `BaseRepository`, `ApiResponses` (`ApiResponse`/`ApiIndexResponse`/`PaginationMeta`), `FieldProps` | Backbone activo |
| `types/` | `FieldType`/`FieldMode`, `IndexViewConfig`, `CreateViewConfig`, `ShowViewConfig`, `ActionTypes`, `RelationTypes`, `FieldDependencies` | Backbone activo |
| `loaders/` | `LoaderShow.vue` (loading full-screen) | Chico, foco único |
| `services/` | `AttachmentService.ts` | Solo lo usa `useAttachment` |
| `utils/` | `errorHandler` (muy usado) · `sanitizeHtml` · `dateParser` · `formErrorHandler` (sin llamadas reales, solo re-exportado) | — |
| `components/` | `RefreshButton`, `ErrorAlert`, `export/ExportDialog`, `pagination/PaginationApp` | Activo |

## Integraciones cruzadas

- **`resources`** es el consumidor universal: monta `IndexView`/`ShowView`/`CreateView` para
  cualquiera de los resources backend-driven sin override custom (los lista `nadota-api/menu`).
- Adopción de `composables/crud/` por **módulos feature propios** es opt-in e inconsistente (ver
  tabla arriba) — no confundir "usa las vistas genéricas via resources" con "usa los composables
  CRUD directo".
- `docs/modules/filters/README.md` (v2) documenta la migración fuera de este `filters/` (v1).

## Gotchas

- **`clearOnChange` no corre al hidratar el formulario** (2026-11-06): `useDependencies` solo
  limpia a los dependientes cuando cambia un campo que ya estaba en `values`; un campo que aparece
  por primera vez (carga del formulario de edición) recalcula visibilidad y opciones sin limpiar.
  Antes la carga contaba como cambio y vaciaba `amount` al editar una mora. Lo pinea
  `composables/__tests__/useDependencies.spec.ts`.
- **Varios `README.md` internos de este módulo son ficción o están gravemente desactualizados** —
  no los tomes como fuente de verdad sin validar contra el código:
  - `fields/README.md` y `fields/USAGE_EXAMPLE.md` describen una arquitectura que no existe
    (carpetas `display/`/`input/`, shape de props distinto al real).
  - `hooks/README.md` documenta 3 hooks; solo existe `useFieldLoader.ts` (`useFormValidation`/
    `useResourceConfig` no existen en ningún lado).
  - `components/README.md` describe una subcarpeta `ui/` y un `NadotaShow.vue` que no existen; el
    contenido real es `RefreshButton`/`ErrorAlert`/`export/`/`pagination/`.
  - `filters/ARCHITECTURE.md` propone composables/plugins/presets que no están implementados —
    es un doc de roadmap, no de estado actual.
- **`FieldMode.FILTER` globa `fields/filter/*.vue`, carpeta que no existe** — código muerto en
  `useFieldLoader`; los filtros son un motor totalmente separado (`filters/`), no reusan `fields/`.
- **Un field `custom`/`customComponent` en una tabla index cae silenciosamente a "Field type not
  found"** — ninguno de los dos tiene variante `index/`.
- **`ResourceEditWrapper` gatea por `components.update`, no `components.edit`** — es fácil
  declarar `components.edit` en el backend por analogía con las otras 3 keys y que no haga nada.
- **`ResourceCreateWrapper` y `ResourceEditWrapper` exigen que el path del override empiece con `/`**
  (`path.startsWith('/')`); `ResourceIndexWrapper` y `ResourceShowWrapper` no tienen esa guarda.
- **`interfaces/responses/ResourceResponse.ts`** (`ResourceIndexResponse`/`ResourceShowResponse`)
  duplica casi campo a campo `ApiIndexResponse`/`ApiResponse` de `ApiResponses.ts` pero no lo usa
  ningún composable de `crud/` — parece código muerto/iteración de naming abandonada.
- **`usePagination` es singleton global por string key** (ver tabla de composables) — el footgun
  más silencioso del módulo: dos repos con el mismo `modelKey()` comparten paginación sin que nada
  lo avise.
- **`useShow` explota síncronamente si `id` es null/undefined** dentro del `queryFn` — hay que
  gatear con `queryOptions.enabled`, quedar "disabled" no alcanza.
- **`useCustomAction`/`useCustomQuery` no invalidan nada automáticamente** (a diferencia de
  `useStore`/`useUpdate`/`useDelete`) — fácil de olvidar el `invalidateQueries` y quedarse con una
  lista stale tras una acción custom.
