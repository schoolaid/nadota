/**
 * Fechas en la zona del market para los fields de nadota (reemplaza `useTimezoneStore` de la app).
 *
 * Devuelve un objeto `reactive` a propósito: `dates.timezone` se lee como string, igual que
 * `tzStore.timezone` (Pinia desenvuelve el computed), así los fields solo cambian el import.
 */
import { computed, reactive } from 'vue'
import { nadotaLocale, nadotaTimezone } from '../../runtime'
import { formatDateOnly, formatDateShort, formatDateTime, toUTC } from '../../utils/dateFormat'

export function useNadotaDates() {
  const ctx = () => ({ timeZone: nadotaTimezone(), locale: nadotaLocale() })

  return reactive({
    timezone: computed(() => nadotaTimezone()),
    formatDateTime: (value: string | Date) => formatDateTime(value, ctx()),
    formatDateOnly: (value: string | Date) => formatDateOnly(value, ctx()),
    formatDateShort: (value: string | Date) => formatDateShort(value, ctx()),
    toUTC: (localDateString: string) => toUTC(localDateString, ctx()),
  })
}
