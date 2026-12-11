/**
 * Detecta si un valor es un formato de solo hora (HH:mm:ss o HH:mm)
 */
export function isTimeOnlyFormat(value: unknown): boolean {
  if (value === null || value === undefined || value === '') {
    return false
  }
  const str = String(value).trim()
  // Matches: "08:00:00", "08:00", "23:59:59"
  return /^\d{1,2}:\d{2}(:\d{2})?$/.test(str)
}

/**
 * Parsea un valor de solo hora y retorna un objeto con horas, minutos, segundos
 */
export function parseTime(value: unknown): { hours: number; minutes: number; seconds: number } | null {
  if (value === null || value === undefined || value === '') {
    return null
  }

  const str = String(value).trim()
  const match = str.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/)

  if (match) {
    return {
      hours: parseInt(match[1], 10),
      minutes: parseInt(match[2], 10),
      seconds: match[3] ? parseInt(match[3], 10) : 0
    }
  }

  return null
}

/**
 * Formatea un objeto de tiempo a string legible
 */
export function formatTime(time: { hours: number; minutes: number; seconds?: number }): string {
  const hours = time.hours.toString().padStart(2, '0')
  const minutes = time.minutes.toString().padStart(2, '0')
  return `${hours}:${minutes}`
}

/**
 * Parsea una fecha que puede venir en múltiples formatos
 *
 * Formatos soportados:
 * - ISO: "2023-01-18 20:24:20" o "2023-01-18T20:24:20"
 * - d/m/Y H:i: "01/05/2025 23:26"
 * - d/m/Y: "01/05/2025"
 * - d-m-Y H:i: "01-05-2025 23:26"
 * - d-m-Y: "01-05-2025"
 * - Time only: "08:00:00" o "08:00" (retorna fecha de hoy con esa hora)
 *
 * @param value - Valor de fecha como string
 * @returns Date object o null si no se puede parsear
 */
export function parseDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') {
    return null
  }

  const dateStr = String(value).trim()

  // Intentar parsear como ISO primero (formato más confiable)
  // Formatos: "2023-01-18 20:24:20", "2023-01-18T20:24:20", "2023-01-18"
  if (/^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
    // Verificar si es solo fecha (sin hora) para evitar problemas de timezone
    // "2025-12-30" debe tratarse como hora local, no UTC
    const dateOnlyMatch = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/)
    if (dateOnlyMatch) {
      const [, year, month, day] = dateOnlyMatch
      const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day))
      if (!isNaN(date.getTime())) {
        return date
      }
    }

    // Si tiene hora, parsear como ISO estándar
    const isoStr = dateStr.replace(' ', 'T')
    const date = new Date(isoStr)
    if (!isNaN(date.getTime())) {
      return date
    }
  }

  // Formato d/m/Y con posible hora: "01/05/2025 23:26" o "01/05/2025"
  const slashMatch = dateStr.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/)
  if (slashMatch) {
    const [, day, month, year, hours = '0', minutes = '0', seconds = '0'] = slashMatch
    const date = new Date(
      parseInt(year),
      parseInt(month) - 1, // Mes es 0-indexed
      parseInt(day),
      parseInt(hours),
      parseInt(minutes),
      parseInt(seconds)
    )
    if (!isNaN(date.getTime())) {
      return date
    }
  }

  // Formato d-m-Y con posible hora: "01-05-2025 23:26" o "01-05-2025"
  const dashMatch = dateStr.match(/^(\d{1,2})-(\d{1,2})-(\d{4})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/)
  if (dashMatch) {
    const [, day, month, year, hours = '0', minutes = '0', seconds = '0'] = dashMatch
    const date = new Date(
      parseInt(year),
      parseInt(month) - 1,
      parseInt(day),
      parseInt(hours),
      parseInt(minutes),
      parseInt(seconds)
    )
    if (!isNaN(date.getTime())) {
      return date
    }
  }

  // Time-only format: "08:00:00" o "08:00"
  const timeMatch = dateStr.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/)
  if (timeMatch) {
    const [, hours, minutes, seconds = '0'] = timeMatch
    const today = new Date()
    today.setHours(parseInt(hours), parseInt(minutes), parseInt(seconds), 0)
    return today
  }

  // Último intento: parseo nativo de JavaScript
  const nativeDate = new Date(dateStr)
  if (!isNaN(nativeDate.getTime())) {
    return nativeDate
  }

  return null
}

/**
 * Formatea una fecha para mostrar en index (compacto)
 *
 * @param date - Date object
 * @param locale - Locale para formateo (default: 'es-ES')
 * @returns String formateado
 */
export function formatDateShort(date: Date, locale = 'es-ES', timeZone?: string): string {
  return date.toLocaleDateString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone
  })
}

/**
 * Formatea una fecha para mostrar en show (detallado)
 *
 * @param date - Date object
 * @param locale - Locale para formateo (default: 'es-ES')
 * @returns String formateado
 */
export function formatDateLong(date: Date, locale = 'es-ES', timeZone?: string): string {
  const dateStr = date.toLocaleDateString(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone
  })

  const timeStr = date.toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
    timeZone
  })

  return `${dateStr} a las ${timeStr}`
}

/**
 * Formatea solo la fecha (sin hora)
 *
 * @param date - Date object
 * @param locale - Locale para formateo (default: 'es-ES')
 * @returns String formateado
 */
export function formatDateOnly(date: Date, locale = 'es-ES', timeZone?: string): string {
  return date.toLocaleDateString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone
  })
}

/**
 * Formatea solo la hora (sin fecha)
 *
 * @param date - Date object
 * @param locale - Locale para formateo (default: 'es-ES')
 * @returns String formateado
 */
export function formatTimeOnly(date: Date, locale = 'es-ES', timeZone?: string): string {
  return date.toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
    timeZone
  })
}
