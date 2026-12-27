import { toast, type ExternalToast } from 'vue-sonner'

/**
 * Cuánto dura un aviso. Un solo lugar para la regla:
 * - lo que se pidió y no se pudo (rechazo del servidor, error, sin respuesta) → `showRefusal`: queda
 *   hasta que lo cierren;
 * - un aviso largo, de cualquier tipo → `noticeOptions`: también queda, no da tiempo de leerlo;
 * - el resto se va solo, como siempre.
 *
 * Si quien llama (o un handler de error de la app) trae su propia `duration`, esa manda.
 */

/** Más de esto (título + descripción) no se alcanza a leer en los 4 s de vue-sonner. */
export const LONG_NOTICE_LENGTH = 80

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

const lastNotice = new Map<string, string>()
let notices = 0

/**
 * `id` para un aviso que reemplaza al anterior con la misma `key`, y cierra ese anterior. No se reusa el
 * mismo `id`: vue-sonner lo actualizaría en su lugar, que puede ser detrás de otros tres, donde no se ve,
 * y con las opciones del viejo. Con uno nuevo sale siempre al frente.
 */
export function freshNoticeId(key: string): string {
  const previous = lastNotice.get(key)
  if (previous) toast.dismiss(previous)
  const id = `${key}#${++notices}`
  lastNotice.set(key, id)
  return id
}

/**
 * Muestra un rechazo o una falla: se queda hasta que lo cierren. Repetir el intento con la misma respuesta
 * deja un solo aviso, otra vez al frente, y no una pila que cerrar uno por uno.
 */
export function showRefusal(message: string, options?: ExternalToast): void {
  if (options?.duration !== undefined) {
    toast.error(message, options)
    return
  }
  const description = typeof options?.description === 'string' ? options.description : ''
  toast.error(message, { ...stay(options), id: options?.id ?? freshNoticeId(`refusal:${message}|${description}`) })
}

/** ¿El evento cayó sobre un aviso? Los dialogs no se cierran por eso: cerrar un aviso no es salir. */
export function isOnNotice(event: { detail?: { originalEvent?: Event } }): boolean {
  const target = event.detail?.originalEvent?.target
  return target instanceof Element && target.closest('[data-sonner-toaster]') !== null
}
