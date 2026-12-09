/**
 * Errores de dominio (los handlers que pasa la app) y errores inesperados (el `report` de la app).
 *
 * Cada camino de nadota que muestra un error del API pregunta primero a `resolveErrorHandling`: un
 * handler puede atenderlo él mismo (`handled`) o sumar opciones al aviso de nadota (`toast`).
 */
import type { AxiosError } from 'axios'
import type { ExternalToast } from 'vue-sonner'
import { nadotaErrorHandlers, nadotaErrorReporter, nadotaT } from './runtime'
import type { ErrorOrigin, ServerErrorReport } from './types'

export type ErrorHandling = { handled: true } | { handled: false; toast?: ExternalToast }

export function resolveErrorHandling(error: unknown, origin: ErrorOrigin): ErrorHandling {
  const response = (error as AxiosError | null | undefined)?.response
  const ctx = { statusCode: response?.status, body: response?.data, origin }
  for (const handler of nadotaErrorHandlers()) {
    const result = handler(error, ctx)
    if (!result) continue
    if ('handled' in result) return { handled: true }
    return { handled: false, toast: result.toast }
  }
  return { handled: false }
}

/**
 * Reporta un 5xx de guardar o cargar un recurso con el `report` de la app. `null` si no es un 5xx o
 * si la app no reporta (marketaid): ahí el aviso queda como siempre.
 */
export function reportServerError(error: unknown, operation: 'save' | 'load' = 'save'): ServerErrorReport | null {
  const status = (error as AxiosError | null | undefined)?.response?.status ?? 0
  if (status < 500) return null
  const report = nadotaErrorReporter()
  if (!report) return null
  const result = report(error, { operation, statusCode: status })
  return { reference: result?.reference ?? null }
}

/** El texto de un 5xx reportado: la referencia para citarle a soporte, o una línea genérica. */
export function serverErrorText(report: ServerErrorReport): string {
  return report.reference
    ? nadotaT('nadota.serverErrorReference', { reference: report.reference.slice(0, 8) })
    : nadotaT('nadota.serverErrorGeneric')
}
