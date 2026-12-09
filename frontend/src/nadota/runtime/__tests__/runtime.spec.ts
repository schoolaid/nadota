import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from 'vue'
import {
  configureNadota,
  createNadota,
  nadotaComponents,
  nadotaErrorHandlers,
  nadotaErrorReporter,
  nadotaHttp,
  nadotaLocale,
  nadotaResourceView,
  nadotaRestoreConfirmText,
  notifyNadotaSaved,
  nadotaShowFields,
  nadotaTimezone,
  resetNadota,
  type NadotaConfig,
  type NadotaHttpClient,
  type NadotaI18n,
} from '..'
import { configureNadotaForTest } from '../testing'

/** Un i18n mínimo con el `locale` que pida el test (string o ref). */
function fakeI18n(locale: NadotaI18n['global']['locale']): NadotaI18n {
  return {
    global: {
      locale,
      t: (key: string) => key,
      te: () => false,
      mergeLocaleMessage: () => {},
    },
  }
}

const fakeHttp = {} as NadotaHttpClient

afterEach(() => resetNadota())

describe('nadota sin configurar', () => {
  it('avisa que falta createNadota en vez de devolver undefined', () => {
    expect(() => nadotaHttp()).toThrowError(/nadota sin configurar/)
    expect(() => nadotaHttp()).toThrowError(/createNadota/)
  })

  it('exige http e i18n', () => {
    expect(() => configureNadota({ i18n: fakeI18n('es') } as unknown as NadotaConfig)).toThrowError(/http/)
    expect(() => configureNadota({ http: () => fakeHttp } as unknown as NadotaConfig)).toThrowError(/i18n/)
  })
})

describe('defaults', () => {
  it('lo opcional no hace nada', () => {
    configureNadotaForTest()
    expect(nadotaShowFields()).toEqual({})
    expect(nadotaResourceView('newsletter', 'show')).toBeUndefined()
    expect(nadotaErrorHandlers()).toEqual([])
    expect(nadotaErrorReporter()).toBeUndefined()
    expect(nadotaTimezone()).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone)
  })

  it('volver a configurar reemplaza la config (HMR)', () => {
    configureNadotaForTest({ timezone: () => 'America/Guatemala' })
    expect(nadotaTimezone()).toBe('America/Guatemala')
    configureNadotaForTest({ timezone: () => 'UTC' })
    expect(nadotaTimezone()).toBe('UTC')
  })
})

describe('nadotaComponents', () => {
  it('carga el mapa una sola vez aunque lo pidan dos a la vez', async () => {
    const map = { '/src/modules/x/views/XShow.vue': async () => ({}) }
    const components = vi.fn(async () => map)
    configureNadotaForTest({ components })

    const [a, b] = await Promise.all([nadotaComponents(), nadotaComponents()])

    expect(components).toHaveBeenCalledTimes(1)
    expect(a).toBe(map)
    expect(b).toBe(map)
  })

  it('si la carga falla, el siguiente pedido reintenta', async () => {
    const map = {}
    const components = vi.fn()
      .mockRejectedValueOnce(new Error('chunk borrado'))
      .mockResolvedValueOnce(map)
    configureNadotaForTest({ components })

    await expect(nadotaComponents()).rejects.toThrow('chunk borrado')
    expect(await nadotaComponents()).toBe(map)
    expect(components).toHaveBeenCalledTimes(2)
  })

  it('sin mapa devuelve uno vacío', async () => {
    configureNadotaForTest()
    expect(await nadotaComponents()).toEqual({})
  })
})

describe('nadotaLocale', () => {
  it('lee el locale como string o como ref, con es-ES si queda vacío', () => {
    configureNadotaForTest({ i18n: fakeI18n('en') })
    expect(nadotaLocale()).toBe('en')
    configureNadotaForTest({ i18n: fakeI18n({ value: 'es' }) })
    expect(nadotaLocale()).toBe('es')
    configureNadotaForTest({ i18n: fakeI18n('') })
    expect(nadotaLocale()).toBe('es-ES')
  })
})

describe('createNadota', () => {
  it('configura nadota al instalarse en la app', () => {
    const app = createApp({})
    app.use(createNadota({ http: () => fakeHttp, i18n: fakeI18n('es') }))
    expect(nadotaHttp()).toBe(fakeHttp)
  })
})

describe('resourceViews', () => {
  it('da la vista propia del recurso por nombre y tipo', () => {
    const show = () => Promise.resolve({})
    configureNadotaForTest({ resourceViews: { newsletter: { show } } })
    expect(nadotaResourceView('newsletter', 'show')).toBe(show)
    expect(nadotaResourceView('newsletter', 'update')).toBeUndefined()
    expect(nadotaResourceView('family', 'show')).toBeUndefined()
    expect(nadotaResourceView(undefined, 'show')).toBeUndefined()
    // Un nombre que coincide con algo del prototipo no es una vista.
    expect(nadotaResourceView('toString', 'show')).toBeUndefined()
  })
})

describe('onSaved', () => {
  it('recibe el registro guardado con el recurso y la operación', () => {
    const onSaved = vi.fn()
    configureNadotaForTest({ onSaved })
    notifyNadotaSaved({ id: 7, name: 'Ana' }, { resourceName: 'students', operation: 'update' })
    expect(onSaved).toHaveBeenCalledWith({ id: 7, name: 'Ana' }, { resourceName: 'students', operation: 'update' })
  })

  it('sin registro en la respuesta llega null; sin hook no pasa nada', () => {
    const onSaved = vi.fn()
    configureNadotaForTest({ onSaved })
    notifyNadotaSaved(undefined, { resourceName: 'students', operation: 'restore' })
    expect(onSaved).toHaveBeenCalledWith(null, { resourceName: 'students', operation: 'restore' })

    configureNadotaForTest()
    expect(() => notifyNadotaSaved({ id: 1 }, { resourceName: 'x', operation: 'create' })).not.toThrow()
  })

  it('un hook que falla (síncrono o promesa) no rompe la pantalla: solo se registra', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    configureNadotaForTest({ onSaved: () => { throw new Error('boom') } })
    expect(() => notifyNadotaSaved({ id: 1 }, { resourceName: 'x', operation: 'create' })).not.toThrow()

    configureNadotaForTest({ onSaved: () => Promise.reject(new Error('boom async')) })
    notifyNadotaSaved({ id: 1 }, { resourceName: 'x', operation: 'create' })
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(error).toHaveBeenCalledTimes(2)
    error.mockRestore()
  })
})

describe('restoreConfirmText', () => {
  it('da el texto propio del recurso, al pedirlo; los demás usan el genérico (undefined)', () => {
    let locale = 'es'
    configureNadotaForTest({
      restoreConfirmText: { stop: () => (locale === 'es' ? 'Las asignaciones no vuelven' : 'Assignments are not restored') },
    })
    expect(nadotaRestoreConfirmText('stop')).toBe('Las asignaciones no vuelven')
    locale = 'en'
    expect(nadotaRestoreConfirmText('stop')).toBe('Assignments are not restored')
    expect(nadotaRestoreConfirmText('route')).toBeUndefined()
    expect(nadotaRestoreConfirmText(undefined)).toBeUndefined()
    expect(nadotaRestoreConfirmText('toString')).toBeUndefined()
  })

  it('sin config no hay textos propios', () => {
    configureNadotaForTest()
    expect(nadotaRestoreConfirmText('stop')).toBeUndefined()
  })
})
