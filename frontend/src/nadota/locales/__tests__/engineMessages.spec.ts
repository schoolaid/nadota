import { afterEach, describe, expect, it } from 'vitest'
import { createI18n } from 'vue-i18n'
import { engineMessages } from '..'
import { nadotaT, resetNadota } from '../../runtime'
import { configureNadotaForTest } from '../../runtime/testing'

afterEach(() => resetNadota())

/** Busca una clave anidada (`a.b.c`) en la lista de mensajes de un locale. */
function lookup(messages: Record<string, unknown>[], path: string): unknown {
  for (const message of messages) {
    const value = path.split('.').reduce<unknown>(
      (node, part) => (node && typeof node === 'object' ? (node as Record<string, unknown>)[part] : undefined),
      message,
    )
    if (value !== undefined) return value
  }
  return undefined
}

describe('engineMessages', () => {
  // Fija a qué locale va cada archivo: se mudaron sin tocar el contenido y cada uno tiene que
  // seguir en el locale de antes (el -en en en, el -es en es).
  it('cada archivo sigue en su locale de siempre', () => {
    expect(lookup(engineMessages.en, 'nadota.selectOption')).toBe('Select option')
    expect(lookup(engineMessages.es, 'nadota.selectOption')).toBe('Seleccionar opción')
  })
})

describe('createNadota suma los textos del motor al i18n de la app', () => {
  it('nadota.*, nadota.common.* y resources.* quedan traducidos', () => {
    configureNadotaForTest()
    expect(nadotaT('nadota.common.cancel')).not.toBe('nadota.common.cancel')
    expect(nadotaT('resources.generalInformation')).not.toBe('resources.generalInformation')
    expect(nadotaT('nadota.actions.create')).not.toBe('nadota.actions.create')
  })

  // El título del aviso de una acción fallida (useShowActions, useIndexActions) le pasa `{ action }`.
  it('nadota.errorIn nombra la acción en es y en', () => {
    configureNadotaForTest()
    expect(nadotaT('nadota.errorIn', { action: 'Enviar nota' })).toBe('Error en Enviar nota')

    resetNadota()
    const en = createI18n({ locale: 'en', messages: { es: {}, en: {} }, missingWarn: false, fallbackWarn: false })
    configureNadotaForTest({ i18n: en })
    expect(nadotaT('nadota.errorIn', { action: 'Send note' })).toBe('Error in Send note')
  })

  // Mismo i18n las dos veces, como en HMR: `configureNadotaForTest()` sin argumentos crea uno nuevo
  // cada vez y no probaría la segunda fusión.
  it('configurar dos veces sobre el mismo i18n no cambia los textos', () => {
    const i18n = createI18n({
      locale: 'es',
      fallbackLocale: 'en',
      messages: { es: {}, en: {} },
      missingWarn: false,
      fallbackWarn: false,
    })
    configureNadotaForTest({ i18n })
    const first = nadotaT('nadota.selectOption')
    const messages = JSON.stringify(i18n.global.getLocaleMessage('es'))
    configureNadotaForTest({ i18n })
    expect(nadotaT('nadota.selectOption')).toBe(first)
    expect(JSON.stringify(i18n.global.getLocaleMessage('es'))).toBe(messages)
  })
})
