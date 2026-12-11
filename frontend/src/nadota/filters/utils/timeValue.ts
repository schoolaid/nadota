/**
 * Hora de un filtro como `HH:mm` (24 h). `parseTimeValue('9:5')` → `{ hours: 9, minutes: 5 }`;
 * un texto que no es una hora válida → `null`.
 */
export function parseTimeValue(value: string | null | undefined): { hours: number; minutes: number } | null {
  if (!value) return null
  const match = /^(\d{1,2}):(\d{1,2})(?::\d{1,2})?$/.exec(value.trim())
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours > 23 || minutes > 59) return null
  return { hours, minutes }
}

/** `formatTimeValue(9, 5)` → `'09:05'`; sin hora → `null` (minutos vacíos cuentan como 00). */
export function formatTimeValue(hours: number | null, minutes: number | null): string | null {
  if (hours === null) return null
  return `${String(hours).padStart(2, '0')}:${String(minutes ?? 0).padStart(2, '0')}`
}
