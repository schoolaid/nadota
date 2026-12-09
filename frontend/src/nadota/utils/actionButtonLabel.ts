/**
 * Textos por defecto de los botones de una acción en el paquete Nadota de PHP (`Action::$confirmButtonText`
 * y `Action::$cancelButtonText`). Llegan en inglés y sin clave i18n, así que el diálogo mostraba «Run Action» y
 * «Cancel». Una acción que no los cambió usa los textos del panel; uno propio se traduce como cualquier label.
 */
const PACKAGE_DEFAULTS = {
  confirm: 'Run Action',
  cancel: 'Cancel',
} as const

/** Texto de un botón del diálogo: `fallback` si el backend no mandó texto o mandó el default del paquete. */
export function actionButtonLabel(
  value: string | null | undefined,
  kind: keyof typeof PACKAGE_DEFAULTS,
  translate: (key: string) => string,
  fallback: string,
): string {
  if (!value || value === PACKAGE_DEFAULTS[kind]) return fallback
  return translate(value)
}
