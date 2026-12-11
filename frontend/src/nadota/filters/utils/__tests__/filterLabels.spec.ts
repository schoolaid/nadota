import { describe, it, expect } from 'vitest'
import { resolveLabel, resolveOptionLabels, type LabelTranslator } from '../filterLabels'

/**
 * i18n falso con las claves reales que envía el backend para credit-card-history.
 * `te` sólo es true para claves conocidas, igual que vue-i18n.
 */
const messages: Record<string, string> = {
  'creditCardHistoryResource.options.transactionType.sale': 'Sale',
  'creditCardHistoryResource.options.transactionType.refund': 'Refund',
  'creditCardHistoryResource.fields.transactionType': 'Transaction Type',
}

const i18n: LabelTranslator = {
  t: (key) => messages[key] ?? key,
  te: (key) => key in messages,
}

describe('resolveLabel', () => {
  it('traduce una clave i18n existente', () => {
    expect(resolveLabel('creditCardHistoryResource.fields.transactionType', i18n)).toBe(
      'Transaction Type',
    )
  })

  it('deja intacto un label plano que no es clave i18n', () => {
    expect(resolveLabel('Transaction Type', i18n)).toBe('Transaction Type')
  })

  it('deja intacta una clave desconocida en vez de romper', () => {
    expect(resolveLabel('foo.bar.baz', i18n)).toBe('foo.bar.baz')
  })
})

describe('resolveOptionLabels', () => {
  it('traduce los labels de las opciones que envía el backend como claves', () => {
    const options = [
      { value: 2, label: 'creditCardHistoryResource.options.transactionType.sale' },
      { value: 5, label: 'creditCardHistoryResource.options.transactionType.refund' },
    ]

    expect(resolveOptionLabels(options, i18n)).toEqual([
      { value: 2, label: 'Sale' },
      { value: 5, label: 'Refund' },
    ])
  })

  it('preserva el resto de props de la opción (color, dot, disabled)', () => {
    const options = [
      {
        value: 2,
        label: 'creditCardHistoryResource.options.transactionType.sale',
        color: 'success',
        dot: true,
        disabled: false,
      },
    ]

    expect(resolveOptionLabels(options, i18n)).toEqual([
      { value: 2, label: 'Sale', color: 'success', dot: true, disabled: false },
    ])
  })

  it('no toca las opciones cuyo label ya viene traducido del API', () => {
    const options = [{ value: 7, label: 'Visa **** 4242' }]

    expect(resolveOptionLabels(options, i18n)).toEqual([{ value: 7, label: 'Visa **** 4242' }])
  })

  it('devuelve una lista vacía sin opciones', () => {
    expect(resolveOptionLabels([], i18n)).toEqual([])
  })
})
