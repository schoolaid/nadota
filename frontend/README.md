# @schoolaid/nadota-vue — el front de nadota

El front (Vue 3) del paquete PHP `schoolaid/nadota`, en el mismo repo: el motor de recursos
(`src/nadota/`) y sus pantallas (`src/resources/`), con sus propios componentes de UI. Pinta las
pantallas CRUD que describe el API de nadota (`/nadota-api/{resource}/resource/info`, `/fields`…).

> **Regla: todo cambio del front de nadota va solo aquí.** Las apps (panel de MarketAid, SchoolAid)
> no tienen copia: lo instalan y lo configuran con `createNadota(config)`. Un arreglo hecho en una app
> no existe para la otra.

El front y el PHP cambian juntos y salen con **el mismo tag** del repo. `version` de este
`package.json` va igual que el tag (el tag es a mano).

## Contenido

```
frontend/
  src/nadota/       el motor (fields, vistas index/show/create, filtros, runtime/createNadota, ui/)
  src/resources/    las pantallas de /resources/:resourceName (wrappers, adapters, routes.ts)
  src/brand/        la marca: la carita, los íconos en dos tonos y sus movimientos (ver «Marca»)
  tsconfig.json     va en el paquete instalado (ver «Por qué lleva tsconfig.json»)
```

Las rutas internas son las de siempre: el código se importa a sí mismo como `@/modules/nadota/...` y
`@/modules/resources/...`. Por eso la app anfitriona define esos dos alias (abajo): así los archivos de
la app que ya importaban `@/modules/nadota/...` siguen igual.

## Instalación (en la app)

### 1. Dependencia desde GitHub, por tag

No se publica en npm. pnpm (≥ 9; probado con 11 y 12) instala la subcarpeta `frontend/` de un tag:

```jsonc
// package.json de la app
"dependencies": {
  "@schoolaid/nadota-vue": "git+https://github.com/schoolaid/nadota.git#v2.1.0&path:/frontend"
}
```

- `#<tag>` es el tag del repo (o una rama o un commit mientras se prueba); `&path:/frontend` es la
  subcarpeta. npm no entiende `path:`: tiene que ser pnpm.
- El repo es público: pnpm baja el tag como el tarball de `codeload.github.com` (el `git archive` de
  GitHub), sin llave ni token, ni en las máquinas ni en el CI del deploy. Por eso `frontend/` **no**
  puede ir con `export-ignore` en `.gitattributes`: el tarball saldría sin el paquete.
- Se instala solo lo de `files`: `src/` sin `__tests__` ni `*.spec.ts`, el README y `tsconfig.json`.
- Subir de versión = cambiar el tag en el `package.json` de la app y `pnpm install`.

Las `peerDependencies` (vue, vue-router, vue-i18n, pinia, @tanstack/vue-query, axios, vue-sonner,
reka-ui, @vueuse/core, vee-validate, @vee-validate/zod, zod, @internationalized/date) las pone la app:
son las instancias que comparte con nadota (el `<Toaster>` de vue-sonner, el `QueryClient`, el router, el
i18n, pinia, y las fechas `CalendarDate` que la app le pasa a los filtros y que usa el calendario de
reka-ui). El resto (tiptap, lucide, date-fns, dompurify…) son `dependencies` del paquete.

### 2. Alias (Vite, Vitest y TypeScript)

Los dos alias van **antes** que `@` (Vite usa el primero que coincide):

```ts
// vite.config.ts (y lo mismo en vitest.config.ts)
const nadota = fileURLToPath(new URL('./node_modules/@schoolaid/nadota-vue/src', import.meta.url))

resolve: {
  alias: [
    { find: /^@\/modules\/nadota(?=\/|$)/, replacement: `${nadota}/nadota` },
    { find: /^@\/modules\/resources(?=\/|$)/, replacement: `${nadota}/resources` },
    { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) },
    // …los demás alias de la app
  ],
},
optimizeDeps: {
  // Sin esto, `vite dev` pre-empaqueta cada `@/modules/nadota/...` como si fuera una dependencia
  // (está en node_modules): recarga a cada rato y pierde el HMR. Va por el prefijo del import,
  // no por el nombre del paquete.
  exclude: ['@schoolaid/nadota-vue', '@/modules/nadota', '@/modules/resources'],
},
```

```jsonc
// tsconfig de la app (el que tiene "@/*")
"paths": {
  "@/modules/nadota": ["./node_modules/@schoolaid/nadota-vue/src/nadota"],
  "@/modules/nadota/*": ["./node_modules/@schoolaid/nadota-vue/src/nadota/*"],
  "@/modules/resources/*": ["./node_modules/@schoolaid/nadota-vue/src/resources/*"],
  "@/*": ["./src/*"]
}
```

### 3. Tailwind 4: `@source`

El paquete no trae CSS compilado: sus clases las genera el Tailwind de la app. Tailwind 4 no mira
`node_modules`, así que hay que decirle, en el CSS de entrada de la app, junto a `@import "tailwindcss"`
(la ruta es relativa a ese archivo; para `src/assets/index.css`):

```css
@source "../../node_modules/@schoolaid/nadota-vue/src";
```

Sin esa línea las pantallas de nadota salen sin estilos (comprobado: el CSS pasa de 70 KB a 4 KB).
Las animaciones de los diálogos y popovers (`animate-in`, `fade-in-0`…) son de `tw-animate-css`: la app
lo importa (`@import "tw-animate-css"`).

### 4. Tokens de tema

Los colores salen de los tokens de tema de la app (`@theme`): el mismo componente se ve con los
colores de cada app. La app tiene que definir estos (los que usan las clases del paquete):

| Grupo | Tokens (`--color-…`) |
|---|---|
| Base | `background`, `foreground`, `canvas`, `card`, `card-foreground`, `popover`, `popover-foreground` |
| Marca | `primary`, `primary-foreground`, `primary-ink`, `primary-ink-lg`, `secondary`, `secondary-foreground`, `accent`, `accent-foreground` |
| Estados | `destructive`, `destructive-foreground`, `destructive-ink`, `destructive-ink-lg`, `success`, `success-foreground`, `success-ink`, `success-ink-lg`, `warning`, `warning-foreground`, `warning-ink`, `warning-ink-lg`, `info`, `info-foreground`, `info-ink`, `info-ink-lg`, `cta`, `cta-foreground`, `cta-ink`, `cta-ink-lg` |
| Neutros | `muted`, `muted-foreground`, `faint`, `ink`, `ink-foreground` |
| Bordes y controles | `border`, `border-strong`, `control-border`, `input`, `ring` |
| Otros | `table-head` (cabecera de tablas), `chart-2` |

Más las sombras `shadow-soft-md`, `shadow-soft-lg` y `shadow-offset-sm` (`--shadow-…`), y el radio
`--radius` (con `--radius-sm/md/lg/xl`). Un token que falte no rompe nada: esa clase no pinta color.

### 5. Configurarlo: `createNadota`

En `main.ts`, después de instalar pinia, vue-i18n, vue-router y `VueQueryPlugin`, y con el `<Toaster>`
de vue-sonner montado en la app:

```ts
import { createNadota } from '@/modules/nadota/runtime'   // por ruta: no arrastra las vistas
import { resourceRoutes } from '@/modules/resources/routes'

app.use(createNadota({
  http: () => Api,                    // obligatorio
  i18n,                               // obligatorio
  timezone: () => 'America/Guatemala',
  // …el resto, en la tabla de abajo
}))
```

## El contrato `createNadota(config)`

Todo lo que nadota necesita de la app entra por aquí (`src/nadota/runtime/types.ts`):

| Clave | Para qué | Si no se pasa |
|---|---|---|
| `http` (obligatoria) | getter del cliente HTTP con la forma `get/post/put/patch/delete/getBlob` (`NadotaHttpClient`). También lo usan los selects (`SelectAsync`) | — |
| `i18n` (obligatoria) | la instancia de vue-i18n de la app; nadota le suma sus textos | — |
| `timezone` | zona en que el API guarda los DateTime: nadota muestra la hora de pared en ella y envía en UTC | la del navegador (el paquete no fija ninguna) |
| `components` | mapa perezoso de piezas custom de la app (`ruta del .vue` → carga) | `{}` |
| `showFields` | fields del detalle por nombre (`->component('<Nombre>')`) → su `.vue` | `{}` |
| `resourceViews` | vistas propias por recurso que el backend no declara: `{ [resourceName]: { show?, update? } }` | `{}` |
| `errors.handlers` | errores de dominio: `(error, { statusCode, body, origin }) => { handled: true } \| { toast } \| undefined` | `[]` |
| `errors.report` | reporta un 5xx de guardar/cargar y devuelve una referencia para el aviso | nada |
| `layout` | envoltorio de las pantallas de resources | un `div` |
| `usePageTitle` | pone el título del registro (breadcrumb/pestaña) | no hace nada |
| `onSaved` | `(record, { resourceName, operation })` después de crear, editar o restaurar | nada |
| `restoreConfirmText` | `{ [resourceName]: () => texto }`: confirmación de restaurar propia de un recurso | el genérico |
| `uploadImage` (nueva) | `(file, { visibility, folder, context }) => Promise<{ success, message, data: { url, path, filename, id? } }>`: sube las imágenes que se pegan, sueltan o eligen en el editor de texto enriquecido (FieldRichText). El endpoint es de la app | la subida falla con un aviso; insertar una imagen por URL sigue funcionando |

Accesores del runtime (para código fuera de `setup`): `nadotaHttp()`, `nadotaI18n()`, `nadotaT()`,
`nadotaLocale()`, `nadotaTimezone()`, `nadotaShowFields()`, `nadotaUploadImage()`, … y `useNadota()` en
componentes. En las pruebas de la app: `configureNadotaForTest(overrides)` de
`@/modules/nadota/runtime/testing`.

Detalle del motor (fields, vistas, piezas custom y cómo las encuentra, filtros v1, gotchas):
`docs/motor.md`; de las pantallas de `/resources/:resourceName` (wrappers, adapters, rutas): `docs/resources.md`
(los dos son los mapas que tenía el panel de MarketAid).

## Lo que exporta

Las apps lo usan por los alias, con las mismas rutas de siempre: `@/modules/nadota` (barrel),
`@/modules/nadota/<carpeta>/<archivo>` y `@/modules/resources/<…>` (p. ej. `resources/routes`). Esa es
la API pública: cambiar una ruta de `src/nadota`, `src/resources` o `src/brand` rompe a las apps que la importen.

Por nombre de paquete (`exports`): `@schoolaid/nadota-vue` (= el barrel de nadota),
`@schoolaid/nadota-vue/nadota/*`, `@schoolaid/nadota-vue/resources/*`, `@schoolaid/nadota-vue/brand` y
`@schoolaid/nadota-vue/brand/*`. Dentro del paquete el código
igual usa `@/modules/...`, así que los alias de arriba hacen falta de todos modos.

## UI propia: `nadota/ui`

`src/nadota/ui/<pieza>.ts` es el único punto de entrada de la UI para el resto del paquete; reexporta las
copias de `src/nadota/ui/components/` (29 piezas shadcn-vue + `CardApp`, con `SelectAsync`,
`SelectAsyncMorph` y `RichTextEditor`, y lo que arrastran: `toggle`, `separator`, `native-select`,
`custom/tone`). Son copias del panel de MarketAid al 2026-12-09, ya independientes: cambiar el shadcn de
una app no cambia el de nadota, ni al revés.

Lo que cambió al copiarlas (sin cambiar lo que se ve):
- `SelectAsync` pide las opciones con el `http` del contrato, no con el Api de la app.
- `RichTextEditor`: avisos con `useNotify`; la subida de imágenes por `uploadImage` del contrato.
- Sus textos viven en `nadotaUi.*` (`src/nadota/locales/{es,en}/ui.json`, mismos textos que `shared.*` y
  `common.*` del panel), y `createNadota` los suma al i18n de la app como el resto de textos del motor.

## Marca

`src/brand/` tiene lo que hace que los paneles se vean de SchoolAid: la carita que abre la app y espera una
pantalla entera, los íconos de área en dos tonos, los movimientos de los íconos y los avisos de que algo
salió bien. Se importa por nombre de paquete, sin alias ni `@source` (es CSS normal, sin clases de Tailwind).

### Encenderla en un panel

```ts
// vite.config.ts: la carita va dentro del HTML y se ve antes de que baje la app
import { brandOpening } from '@schoolaid/nadota-vue/brand/vite.mjs'

plugins: [vue(), brandOpening()]   // brandOpening({ theme: 'light' }) si el panel no tiene modo oscuro
```

```ts
// main.ts
import '@schoolaid/nadota-vue/brand/brand.css'   // trae la barra de nprogress: quita `nprogress/nprogress.css`
import { installBrandMotion, leaveOpening } from '@schoolaid/nadota-vue/brand'

installBrandMotion()                     // basura, refrescar, descargar y enviar se mueven al usarlos (en el menú no)
app.mount('#app')
// Hasta que alguien la llama, la carita sigue encima; también se va si la primera pantalla no carga.
router.isReady().then(leaveOpening, leaveOpening)
```

Los colores son las variables del tema sin el prefijo `--color-`, cada una con un color completo (`#fff`,
`oklch(…)`; no solo los números de un `hsl()`): `--primary`, `--card`, `--border`,
`--foreground`, `--muted-foreground`, `--success` y `--success-ink`. Si el panel define `--brand-blue`,
`--brand-yellow` y `--brand-coral`, también las usa.

### Las piezas

| Pieza | Para qué | Props |
|---|---|---|
| `LoadingState` | la espera de una pantalla entera: la carita y qué se está abriendo | `text` (obligatorio), `square` (`true`: sobre un cuadro blanco), `delay` (`300` ms antes de aparecer) |
| `SaidFace` | la carita sola | `size` (`62`), `moving` (`true`) |
| `SuccessCheck` | el check grande de algo importante que salió bien | ninguna |
| `EmptyState` (en `nadota/ui/empty-state`) | una pantalla vacía, con el ícono de su lista | `tone`: `brand` (azul), `neutral` (gris) o `success`. Sin él lo decide el ícono: gris si avisa de un error, de que no hubo resultados o de falta de permiso |

- **Íconos de área:** `drawnIcon('Users')` devuelve el dibujo en dos tonos de ese nombre de lucide, o `null`
  si no hay. `moveIcon(svg, { hop: true })` lo mueve una vez; con `hop`, el que no tiene movimiento propio da
  un saltito.
- **Copiar:** `const { copied, copy } = useCopy()`, y en el botón
  `<Check v-if="copied" class="brand-draw" /><Copy v-else />`.
- **Clases para cualquier ícono de lucide:** `brand-duo` le pinta el segundo tono, `brand-draw` dibuja el
  check al aparecer y `brand-seek` pasea la lupa mientras se busca.
- `brand.css` también cambia, sin tocar cada pantalla, el ícono de «cargando» de lucide
  (`<Loader2 class="animate-spin" />`) por la sonrisa que da vueltas, y los avisos de vue-sonner.
- Con «reducir movimiento» en el sistema todo queda quieto menos la sonrisa de los botones.

### Si un panel sube de versión sin encenderla

Cambian tres cosas:
- Un registro que se está abriendo muestra la carita en vez de bloques grises. Necesita las variables
  `--primary`, `--card`, `--border`, `--foreground` y `--muted-foreground` como las pide «Encenderla».
- Los íconos de `EmptyState` salen en azul (sin el segundo tono, que lo pone `brand.css`). Un error que use otro
  ícono que los grises de la tabla tiene que pedir `tone="neutral"`.
- Una lista que no cargó dice «Error al cargar», en gris, en vez de que no hay registros.

## Copias puras que hay que mantener iguales a mano

Dentro del paquete para no importar la app. **Si se cambia la de la app, cambiar esta (y al revés):**
`composables/utilities/useUserPreferences` (mismas claves `schoolaid:prefs:<scope>:<tipo>[:<sub>]`),
`composables/utilities/useNotify` (mismas duraciones que `useSonner`), `useNadotaDates` +
`utils/dateFormat` (misma salida que el store de zona horaria de la app; la prueba de paridad vive en la
app, porque compara con la app), `utils/cn`, `utils/filterAllowedOptions` y `useObjectToFormData`.

## La frontera

El paquete no importa ninguna app: solo paquetes npm declarados en `package.json` y a sí mismo. Lo
vigilan:
- `src/nadota/__tests__/boundary.spec.ts` (con `pnpm test`): ningún `@/…` que no sea
  `@/modules/nadota|resources`, ni `@components`, ni un relativo que se escape de `src/`; ningún
  `import.meta.glob` que busque en la app; y cada import npm del código está en `dependencies` o
  `peerDependencies`.
- La regla `nadota/boundary` de `eslint.config.ts` (`pnpm lint`).

## Desarrollar y probar

```bash
cd frontend
pnpm install
pnpm test          # vitest: las pruebas de nadota/, resources/ y la UI
pnpm lint          # la frontera
pnpm type-check    # vue-tsc (hoy con errores de tipos heredados del panel; ninguno nuevo)
```

### Probarlo en una app sin tag (worktree local)

```bash
# en la app
pnpm add @schoolaid/nadota-vue@file:/ruta/al/worktree/de/nadota/frontend
```

`file:` copia el paquete al store como si viniera de un tag (respeta `files` y comparte los peers de la
app): es la prueba más fiel. Después de cada cambio en el paquete, `pnpm install` en la app lo vuelve
a copiar (comprobado con pnpm 12). Para ver los cambios al vuelo usar `link:` en vez de `file:`, y en Vite
`resolve.dedupe: ['vue', 'vue-router', 'vue-i18n', 'pinia', '@tanstack/vue-query', 'vue-sonner', 'reka-ui']`
(con `link:` el paquete resuelve sus propios `node_modules` y habría dos Vue). Antes de subir, volver a la
dependencia por tag.

### Por qué lleva `tsconfig.json`

`@vue/compiler-sfc` (el plugin de Vue de la app) resuelve los tipos importados en `defineProps<Tipo>()`
con el tsconfig más cercano al `.vue`, que es el del paquete. Sin él, el build de la app falla con
«Failed to resolve import source "@/modules/nadota"». Por eso `tsconfig.json` va en `files` y no extiende
nada (`@vue/tsconfig` es devDependency y no se instala); `pnpm type-check` usa `tsconfig.check.json`.
