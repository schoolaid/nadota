import { formatNumber } from './formatNumber'

/**
 * Porcentaje para mostrar en show/index (`Percentage` del paquete PHP): el número tal cual se guarda
 * (0–100, sin multiplicar), con hasta `decimals` decimales y el separador de `formatNumber`. Acepta
 * el decimal de BD como texto (`"12.50"`). `null` si no hay número que mostrar; el signo `%` lo pone
 * el componente.
 */
export function formatPercentage(value: unknown, decimals: unknown = 2): string | null {
  const digits = typeof decimals === 'number' && Number.isInteger(decimals) && decimals >= 0 ? decimals : 2
  return formatNumber(value, digits)
}
