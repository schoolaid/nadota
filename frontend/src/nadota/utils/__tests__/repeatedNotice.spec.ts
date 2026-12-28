// @vitest-environment jsdom
/**
 * Contra el `<Toaster>` real de vue-sonner: enseña tres avisos y guarda el resto detrás. Un rechazo que se
 * repite tiene que volver al frente, o quien reintenta no ve que pasara nada.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { Toaster, toast } from 'vue-sonner'

vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-i18n')>()),
  useI18n: () => ({ t: (key: string) => key, te: () => false }),
}))

import { showRefusal } from '../noticeOptions'
import { handleApiError } from '../errorHandler'
import { useIndexActions } from '../../views/IndexView/composables/useIndexActions'
import { configureNadotaForTest } from '../../runtime/testing'

enableAutoUnmount(afterEach)

/** Lo que dura un aviso normal en estas pruebas; vue-sonner tarda 200 ms más en quitarlo. */
const TIMED = 100
const settle = () => new Promise((resolve) => setTimeout(resolve, 450))

beforeEach(() => {
  configureNadotaForTest()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  mount(Toaster, { props: { duration: TIMED }, attachTo: document.body })
})
afterEach(async () => {
  toast.dismiss()
  await settle()
})

const notices = () => [...document.querySelectorAll('[data-sonner-toast]')]
/** Del frente hacia atrás. */
const titles = () => notices().map((notice) => notice.querySelector('[data-title]')!.textContent!.trim())
const visible = () => titles().filter((_, index) => notices()[index]!.getAttribute('data-visible') === 'true')

async function refuseAll(...messages: string[]) {
  for (const message of messages) {
    showRefusal(message)
    await settle()
  }
}

describe('un rechazo que se repite', () => {
  it('detrás de tres más nuevos vuelve al frente, y sigue siendo uno solo', async () => {
    await refuseAll('Viejo', 'A', 'B', 'C')
    expect(visible()).toEqual(['C', 'B', 'A'])

    await refuseAll('Viejo')
    expect(titles()).toEqual(['Viejo', 'C', 'B', 'A'])
    expect(visible()).toContain('Viejo')

    await refuseAll('Viejo')
    expect(titles()).toEqual(['Viejo', 'C', 'B', 'A'])
  })

  it('después de cerrarlo a mano sale otra vez', async () => {
    await refuseAll('Viejo')
    notices()[0]!.querySelector<HTMLElement>('[data-close-button]')!.click()
    await settle()
    expect(titles()).toEqual([])

    await refuseAll('Viejo')
    expect(titles()).toEqual(['Viejo'])
  })

  it('otra descripción es otro aviso', async () => {
    showRefusal('No', { description: 'a' })
    showRefusal('No', { description: 'b' })
    await settle()
    expect(titles()).toEqual(['No', 'No'])
  })

  it('el mismo texto en el mensaje y en dos campos de un 422 es un solo aviso', async () => {
    const same = 'Falta el nombre.'
    const shown = vi.spyOn(toast, 'error')
    handleApiError({ response: { status: 422, data: { message: same, errors: { a: [same], b: [same], c: ['Otro.'], d: ['Otro.'] } } } })
    await settle()
    expect(titles()).toEqual(['Otro.', same])
    // Sin abrir y cerrar el mismo aviso de camino.
    expect(shown).toHaveBeenCalledTimes(2)
    shown.mockRestore()
  })
})

describe('una acción en lote que se repite', () => {
  const run = (handler: () => Promise<void>, extra: object = {}) =>
    useIndexActions<{ id: number }>().executeBulkAction({ id: 'send', label: 'Enviar', handler, ...extra }, [{ id: 1 }])
  const fail = () => run(() => Promise.reject(new Error('No'))).catch(() => {})

  it('si la falla quedó atrás, el «Ejecutando…» sale al frente en su lugar', async () => {
    await fail()
    await refuseAll('A', 'B', 'C')
    expect(visible()).not.toContain('nadota.errorIn')

    let finish = () => {}
    const running = run(() => new Promise<void>((resolve) => (finish = resolve)))
    await settle()
    expect(titles()).toEqual(['nadota.executing', 'C', 'B', 'A'])
    finish()
    await running
  })

  it('una falla se queda; el éxito que la sigue la quita y se va solo', async () => {
    await fail()
    await settle()
    expect(titles()).toEqual(['nadota.errorIn'])

    await run(() => Promise.resolve())
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(titles()[0]).toBe('nadota.actionCompleted')
    await settle()
    expect(titles()).toEqual([])
  })

  it('si la app ya avisó del error, el «Ejecutando…» se cierra y queda solo el aviso de la app', async () => {
    configureNadotaForTest({
      errors: { handlers: [() => { toast.error('Abre el turno', { duration: Infinity }); return { handled: true } }] },
    })
    let reject = (_: Error) => {}
    const running = run(() => new Promise<void>((_, fails) => (reject = fails))).catch(() => {})
    await settle()
    expect(titles()).toEqual(['nadota.executing'])
    reject(new Error('No'))
    await running
    await settle()
    expect(titles()).toEqual(['Abre el turno'])
  })

  it('una silenciosa que falla dos veces, con otro motivo, deja un aviso', async () => {
    const silent = (reason: string) => run(() => Promise.reject(new Error(reason)), { silent: true }).catch(() => {})
    await silent('No')
    await settle()
    await silent('Tampoco')
    await settle()
    expect(titles()).toEqual(['nadota.errorIn'])
  })
})
