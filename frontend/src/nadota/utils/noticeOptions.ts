import type { ExternalToast } from 'vue-sonner'

/**
 * Cuánto dura un aviso. Un solo lugar para la regla:
 * - lo que se pidió y no se pudo (rechazo del servidor, error, sin respuesta) → `refusalOptions`: queda
 *   hasta que lo cierren;
 * - un aviso largo, de cualquier tipo → `noticeOptions`: también queda, no da tiempo de leerlo;
 * - el resto se va solo, como siempre.
 *
 * Si quien llama (o un handler de error de la app) trae su propia `duration`, esa manda.
 */

/** Más de esto (título + descripción) no se alcanza a leer en los 4 s de vue-sonner. */
export const LONG_NOTICE_LENGTH = 80

/** Duración por defecto de vue-sonner. */
export const NOTICE_DURATION = 4000

/** Vuelve a uno normal un aviso que reusa el `id` de otro que se quedaba: vue-sonner hereda sus opciones. */
export const TIMED_NOTICE = { duration: NOTICE_DURATION, closeButton: false } satisfies ExternalToast

function stay(options?: ExternalToast): ExternalToast {
  return {
    ...options,
    duration: Infinity,
    closeButton: true,
    // Un dialog modal abierto apaga los clics del resto de la página: sin esto no se podría cerrar.
    style: { pointerEvents: 'auto', ...options?.style },
  }
}

function textLength(message: string, options?: ExternalToast): number {
  const description = options?.description
  return message.length + (typeof description === 'string' ? description.length : 0)
}

/** Opciones de un aviso cualquiera: si es largo, se queda; si no, las mismas que llegaron. */
export function noticeOptions(message: string, options?: ExternalToast): ExternalToast | undefined {
  if (options?.duration !== undefined || textLength(message, options) <= LONG_NOTICE_LENGTH) return options
  return stay(options)
}

/**
 * Opciones de un rechazo o una falla: se queda hasta que lo cierren. El `id` sale del texto: repetir el
 * intento con la misma respuesta deja un aviso, no una pila que cerrar uno por uno.
 */
export function refusalOptions(message: string, options?: ExternalToast): ExternalToast {
  if (options?.duration !== undefined) return options
  const description = typeof options?.description === 'string' ? options.description : ''
  return { id: `refusal:${message}|${description}`, ...stay(options) }
}

/** ¿El evento cayó sobre un aviso? Los dialogs no se cierran por eso: cerrar un aviso no es salir. */
export function isOnNotice(event: { detail?: { originalEvent?: Event } }): boolean {
  const target = event.detail?.originalEvent?.target
  return target instanceof Element && target.closest('[data-sonner-toaster]') !== null
}
