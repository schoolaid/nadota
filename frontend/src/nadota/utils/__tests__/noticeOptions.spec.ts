import { describe, expect, it, vi } from 'vitest'

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), loading: vi.fn(), dismiss: vi.fn(), warning: vi.fn() }))
vi.mock('vue-sonner', () => ({ toast }))
vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-i18n')>()),
  useI18n: () => ({ t: (key: string) => key, te: () => false }),
}))

import { LONG_NOTICE_LENGTH, noticeOptions, refusalOptions } from '../noticeOptions'
import { notifyActionAnswer } from '../actionError'
import { resourceSaveErrorOptions } from '@/modules/resources/utils/resourceErrorMessage'
import { useIndexActions } from '../../views/IndexView/composables/useIndexActions'
import { configureNadotaForTest } from '../../runtime/testing'

const STAYS = { duration: Infinity, closeButton: true }
const text = (length: number) => 'x'.repeat(length)

describe('noticeOptions', () => {
  it('uno corto queda como estaba; pasado el límite, se queda', () => {
    expect(noticeOptions(text(LONG_NOTICE_LENGTH))).toBeUndefined()
    expect(noticeOptions(text(LONG_NOTICE_LENGTH + 1))).toMatchObject(STAYS)
  })

  it('cuenta también la descripción', () => {
    expect(noticeOptions(text(40), { description: text(41) })).toMatchObject({ ...STAYS, description: text(41) })
    expect(noticeOptions(text(40), { description: text(40) })).toEqual({ description: text(40) })
  })

  it('la duración de quien llama manda', () => {
    expect(noticeOptions(text(200), { duration: 9 })).toEqual({ duration: 9 })
  })
})

describe('refusalOptions', () => {
  it('se queda aunque sea corto, y se puede cerrar con un dialog abierto', () => {
    expect(refusalOptions('No')).toMatchObject({ ...STAYS, style: { pointerEvents: 'auto' } })
  })

  it('el mismo rechazo comparte id; otro texto u otra descripción, no', () => {
    const id = refusalOptions('No', { description: 'a' }).id
    expect(refusalOptions('No', { description: 'a' }).id).toBe(id)
    expect(refusalOptions('No', { description: 'b' }).id).not.toBe(id)
    expect(refusalOptions('Nunca', { description: 'a' }).id).not.toBe(id)
  })

  it('el id, el estilo y la duración de quien llama mandan', () => {
    expect(refusalOptions('No', { id: 'mine', style: { color: 'red' } })).toMatchObject({ id: 'mine', style: { color: 'red', pointerEvents: 'auto' } })
    expect(refusalOptions('No', { duration: 9 })).toEqual({ duration: 9 })
  })
})

describe('lo que contesta una acción', () => {
  it('un danger se queda; un message corto se va solo y uno largo se queda', () => {
    notifyActionAnswer('danger', 'No')
    expect(toast.error).toHaveBeenLastCalledWith('No', expect.objectContaining(STAYS))
    notifyActionAnswer('message', 'Listo')
    expect(toast.success).toHaveBeenLastCalledWith('Listo', undefined)
    notifyActionAnswer('message', text(120))
    expect(toast.success).toHaveBeenLastCalledWith(text(120), expect.objectContaining(STAYS))
  })
})

describe('guardar un recurso', () => {
  const failed = (status: number, data: unknown) => ({ response: { status, data } })

  it('un rechazo se queda; «revisa el campo marcado» no', () => {
    expect(resourceSaveErrorOptions(failed(422, { message: 'No' }), 'No')).toMatchObject(STAYS)
    expect(resourceSaveErrorOptions(failed(422, { errors: {} }), 'No')).toMatchObject(STAYS)
    expect(resourceSaveErrorOptions(failed(422, { errors: { name: ['x'] } }), 'Revisa')).toBeUndefined()
  })
})

// El «Ejecutando…», el éxito y la falla comparten id, y vue-sonner hereda las opciones del anterior.
describe('una acción en lote que falla y luego sale bien', () => {
  it('no deja el éxito pegado con la duración de la falla', async () => {
    configureNadotaForTest()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { executeBulkAction } = useIndexActions<{ id: number }>()
    const handler = vi.fn().mockRejectedValueOnce(new Error('No')).mockResolvedValueOnce(undefined)
    const bulk = { id: 'send', label: 'Enviar', handler }

    await expect(executeBulkAction(bulk, [{ id: 1 }])).rejects.toBeTruthy()
    expect(toast.error).toHaveBeenLastCalledWith('nadota.errorIn', expect.objectContaining({ ...STAYS, id: 'send' }))

    await executeBulkAction(bulk, [{ id: 1 }])
    const timed = expect.objectContaining({ id: 'send', duration: 4000, closeButton: false })
    expect(toast.loading).toHaveBeenLastCalledWith('nadota.executing', timed)
    expect(toast.success).toHaveBeenLastCalledWith('nadota.actionCompleted', timed)
  })
})
