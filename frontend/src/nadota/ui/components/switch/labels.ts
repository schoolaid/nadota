/** Texto dentro del track. Decorativo: el role=switch lleva el estado. */
export function switchLabels(locale: string): { on: string; off: string } {
  return locale.toLowerCase().startsWith('es') ? { on: 'SÍ', off: 'NO' } : { on: 'ON', off: 'OFF' }
}
