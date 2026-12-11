/**
 * Formateo de fechas de nadota, con la misma salida que el store de timezone de la app
 * (`stores/app/timezone.ts`: `formatDateTime`, `formatDateOnly`, `formatDateShort`, `toUTC`). Copia
 * pura: la zona y el locale entran por parámetro (`useNadotaDates` los saca del contrato). Si se
 * cambia uno, cambiar el otro; `stores/__tests__/timezoneNadotaParity.spec.ts` los compara.
 */
import { fromZonedTime } from 'date-fns-tz'

export interface DateFormatContext {
  timeZone: string
  locale: string
}

/**
 * Un "YYYY-MM-DD" es un día de calendario, no un instante: no se convierte a ninguna zona. Se arma a
 * mediodía UTC y se formatea en UTC, así el día nunca se corre. Lo demás es un instante y se formatea
 * en la zona del market.
 */
function resolveDay(value: string | Date, timeZone: string): { date: Date; timeZone: string } {
  const dayOnly = typeof value === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null
  if (dayOnly) {
    const [, year, month, day] = dayOnly
    return {
      date: new Date(Date.UTC(Number(year), Number(month) - 1, Number(day), 12)),
      timeZone: 'UTC',
    }
  }
  return { date: value instanceof Date ? value : new Date(value), timeZone }
}

/** Fecha y hora en la zona del market. */
export function formatDateTime(value: string | Date, { timeZone, locale }: DateFormatContext): string {
  const date = value instanceof Date ? value : new Date(value)
  if (isNaN(date.getTime())) return ''

  const dateStr = date.toLocaleDateString(locale, { year: 'numeric', month: 'long', day: 'numeric', timeZone })
  const timeStr = date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', timeZone })

  return `${dateStr} a las ${timeStr}`
}

/** Solo fecha. Un `Y-m-d` se pinta tal cual; un instante, en la zona del market. */
export function formatDateOnly(value: string | Date, ctx: DateFormatContext): string {
  const { date, timeZone } = resolveDay(value, ctx.timeZone)
  if (isNaN(date.getTime())) return ''

  return date.toLocaleDateString(ctx.locale, { year: 'numeric', month: 'short', day: 'numeric', timeZone })
}

/**
 * Un datetime sin zona (`2026-07-02T14:30:00`) → ISO en UTC para el API, leyéndolo como hora de pared
 * en la zona del market (no la del navegador). Con `Z` u offset ya es un instante: solo se normaliza.
 * Si no se puede leer, devuelve lo que recibió.
 */
export function toUTC(localDateString: string, { timeZone }: Pick<DateFormatContext, 'timeZone'>): string {
  if (/(Z|[+-]\d{2}:?\d{2})$/.test(localDateString)) {
    const date = new Date(localDateString)
    return isNaN(date.getTime()) ? localDateString : date.toISOString()
  }

  const zoned = fromZonedTime(localDateString, timeZone)
  return isNaN(zoned.getTime()) ? localDateString : zoned.toISOString()
}

/** Fecha corta con hora (listados). */
export function formatDateShort(value: string | Date, { timeZone, locale }: DateFormatContext): string {
  const date = value instanceof Date ? value : new Date(value)
  if (isNaN(date.getTime())) return ''

  return date.toLocaleDateString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  })
}
