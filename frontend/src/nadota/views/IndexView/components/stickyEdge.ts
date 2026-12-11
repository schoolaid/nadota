/**
 * Fondos opacos para las celdas sticky de la tabla del index.
 *
 * El thead y la columna ⋮ son `position: sticky`: con un fondo translúcido (`bg-secondary/50`,
 * `hover:bg-primary/5`) el contenido que scrollea por debajo se transparenta. Estos colores son la
 * misma mezcla que ese translúcido sobre `--card`, pero sólidos.
 */
// Token del tema (`--color-table-head`, `assets/index.css`): lo comparten las tablas hechas a mano
export const HEAD_BG_STICKY = 'bg-table-head'
export const ROW_BG_SELECTED = 'bg-[color-mix(in_oklab,var(--color-primary)_5%,var(--color-card))]'
export const ROW_BG_HOVER_CLICKABLE =
  'group-hover:bg-[color-mix(in_oklab,var(--color-primary)_5%,var(--color-card))]'
export const ROW_BG_HOVER = 'group-hover:bg-[color-mix(in_oklab,var(--color-secondary)_30%,var(--color-card))]'

/**
 * Sombra a la izquierda de la columna ⋮ mientras queden columnas tapadas por ella. `IndexView`
 * marca el contenedor del `<Table>` (`group/table`) con `data-overflow-right="true"`.
 * Es un degradado en `::before` y no un `box-shadow`: con `border-collapse: collapse` (preflight)
 * el navegador no pinta `box-shadow` en celdas de tabla.
 */
export const STICKY_EDGE_SHADOW = [
  'before:pointer-events-none before:absolute before:inset-y-0 before:right-full before:w-3',
  'before:bg-linear-to-l before:from-black/10 dark:before:from-black/40 before:to-transparent',
  'before:opacity-0 before:transition-opacity group-data-[overflow-right=true]/table:before:opacity-100',
].join(' ')
