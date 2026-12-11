import { CalendarDate } from '@internationalized/date'
import { parseISO } from 'date-fns'
import { fromZonedTime } from 'date-fns-tz'

const NAIVE = /^\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}(?::\d{2})?)?$/

/**
 * Instante real de un valor de fecha del backend de nadota.
 *
 * `DateTime`/`Date` devuelven la hora de pared **sin zona** («2026-09-01 22:39:13»): la del servidor,
 * que guarda en su zona (America/Guatemala), no en UTC. Se interpreta como hora de pared en la zona
 * del tenant. Antes se leía como hora del browser y al guardar se convertía a UTC: cada edición de
 * la hora corría el valor +6 h.
 *
 * Un valor con zona explícita (`Z` u offset) ya es un instante y se respeta.
 */
export function parseWallDateTime(value: unknown, timeZone: string): Date | undefined {
  if (value === null || value === undefined || value === '') return undefined
  if (value instanceof Date) return isNaN(value.getTime()) ? undefined : value
  const str = String(value).trim()
  const date = NAIVE.test(str) ? fromZonedTime(str.replace(' ', 'T'), timeZone) : parseISO(str)
  return isNaN(date.getTime()) ? undefined : date
}

/**
 * Lo que envía un DateTime al guardar: la hora de pared elegida en la zona del market (los getters
 * locales de `wall`), como instante ISO en UTC («2026-09-01T04:39:00.000Z»). El backend de nadota
 * convierte un valor con zona a la suya (FLD-021), así que no depende de en qué zona guarda el
 * servidor. Antes se mandaba la hora de pared sin zona y dependía de que coincidieran.
 */
export function wallTimeToUtcIso(wall: Date, timeZone: string): string {
  const pad = (n: number, len = 2) => String(n).padStart(len, '0')
  const naive =
    `${pad(wall.getFullYear(), 4)}-${pad(wall.getMonth() + 1)}-${pad(wall.getDate())}` +
    `T${pad(wall.getHours())}:${pad(wall.getMinutes())}:${pad(wall.getSeconds())}`
  return fromZonedTime(naive, timeZone).toISOString()
}

/**
 * Día de un `Date` (por sus getters locales) como `CalendarDate`, para abrir el calendario en el mes
 * de la fecha guardada y marcarla. Para un DateTime, pasar el `Date` ya llevado a la zona del tenant
 * (`toZonedTime`). Sin fecha: `undefined` (el calendario abre en el mes actual).
 */
export function toCalendarDate(date: Date | undefined): CalendarDate | undefined {
  if (!date || isNaN(date.getTime())) return undefined
  return new CalendarDate(date.getFullYear(), date.getMonth() + 1, date.getDate())
}
