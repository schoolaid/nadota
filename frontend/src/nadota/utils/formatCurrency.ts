/**
 * Monto del field Currency para show/index, con las props que manda el backend (`symbol`,
 * `symbolPosition`, `decimals`, `thousandsSeparator`, `decimalSeparator`).
 *
 * El signo va en el número: antes se formateaba el valor absoluto y el negativo solo se pintaba en
 * rojo, así que -1234.5 se leía «$1,234.50» (al copiarlo, con lector de pantalla o sin ver colores).
 */
export interface CurrencyConfig {
  /** Vacío = sin símbolo (`->symbol('')`). */
  symbol: string
  symbolPosition: 'prefix' | 'suffix'
  decimals: number
  thousandsSeparator: string
  decimalSeparator: string
}

export function currencyConfig(props: Record<string, unknown> | undefined): CurrencyConfig {
  const cp = props ?? {}
  const decimals = Number(cp.decimals)
  return {
    // `currency` no lo manda el Currency del paquete; se mantiene por fields propios que lo usen
    symbol: typeof cp.symbol === 'string' ? cp.symbol : typeof cp.currency === 'string' ? cp.currency : '$',
    symbolPosition: cp.symbolPosition === 'suffix' ? 'suffix' : 'prefix',
    // toFixed() revienta fuera de 0–100
    decimals: Number.isInteger(decimals) && decimals >= 0 && decimals <= 20 ? decimals : 2,
    thousandsSeparator: typeof cp.thousandsSeparator === 'string' ? cp.thousandsSeparator : ',',
    decimalSeparator: typeof cp.decimalSeparator === 'string' ? cp.decimalSeparator : '.',
  }
}

/** `null` si no hay número que mostrar. */
export function formatCurrency(value: unknown, config: CurrencyConfig): { text: string; negative: boolean } | null {
  if (value === null || value === undefined || value === '') return null
  const num = Number(value)
  if (!Number.isFinite(num)) return null
  const fixed = Math.abs(num).toFixed(config.decimals)
  // -0.001 con 2 decimales queda «0.00»: sin signo
  const negative = num < 0 && Number(fixed) !== 0
  const [integer, decimal] = fixed.split('.')
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, config.thousandsSeparator)
  const amount = decimal !== undefined ? `${grouped}${config.decimalSeparator}${decimal}` : grouped
  return { text: negative ? `-${amount}` : amount, negative }
}
