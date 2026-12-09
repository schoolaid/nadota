import { describe, expect, it } from 'vitest'
import { currencyConfig, formatCurrency } from '../formatCurrency'

const usd = currencyConfig({ symbol: '$', symbolPosition: 'prefix', decimals: 2, thousandsSeparator: ',', decimalSeparator: '.' })

describe('formatCurrency', () => {
  it('agrupa miles y fija los decimales', () => {
    expect(formatCurrency(1234.5, usd)).toEqual({ text: '1,234.50', negative: false })
    expect(formatCurrency('1500.00', usd)).toEqual({ text: '1,500.00', negative: false })
    expect(formatCurrency(0, usd)).toEqual({ text: '0.00', negative: false })
  })

  it('pone el signo en los negativos (antes solo los pintaba en rojo)', () => {
    expect(formatCurrency(-1234.5, usd)).toEqual({ text: '-1,234.50', negative: true })
    expect(formatCurrency('-5', usd)).toEqual({ text: '-5.00', negative: true })
  })

  it('no muestra «-0.00» cuando el negativo redondea a cero', () => {
    expect(formatCurrency(-0.001, usd)).toEqual({ text: '0.00', negative: false })
  })

  it('respeta separadores y decimales del backend', () => {
    const eur = currencyConfig({ symbol: '€', symbolPosition: 'suffix', decimals: 0, thousandsSeparator: '.', decimalSeparator: ',' })
    expect(formatCurrency(1234567.8, eur)).toEqual({ text: '1.234.568', negative: false })
  })

  it('devuelve null sin número', () => {
    expect(formatCurrency(null, usd)).toBeNull()
    expect(formatCurrency('', usd)).toBeNull()
    expect(formatCurrency('abc', usd)).toBeNull()
  })
})

describe('currencyConfig', () => {
  it('respeta un símbolo vacío (antes caía a «$»)', () => {
    expect(currencyConfig({ symbol: '' }).symbol).toBe('')
  })

  it('usa los defaults sin props y no acepta decimales inválidos', () => {
    expect(currencyConfig(undefined)).toEqual({ symbol: '$', symbolPosition: 'prefix', decimals: 2, thousandsSeparator: ',', decimalSeparator: '.' })
    expect(currencyConfig({ decimals: -1 }).decimals).toBe(2)
    expect(currencyConfig({ decimals: 0 }).decimals).toBe(0)
  })
})
