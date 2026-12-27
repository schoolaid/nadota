import { beforeEach, describe, expect, it, vi } from 'vitest'

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), loading: vi.fn(), dismiss: vi.fn(), warning: vi.fn() }))
vi.mock('vue-sonner', () => ({ toast }))

import { LONG_NOTICE_LENGTH, noticeOptions, showRefusal } from '../noticeOptions'
import { notifyActionAnswer } from '../actionError'
import { notifySaveFailure } from '@/modules/resources/utils/resourceErrorMessage'

const STAYS = { duration: Infinity, closeButton: true }
const text = (length: number) => 'x'.repeat(length)

beforeEach(() => Object.values(toast).forEach((mock) => mock.mockReset()))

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

describe('showRefusal', () => {
  const shown = () => toast.error.mock.lastCall!

  it('se queda aunque sea corto, y se puede cerrar con un dialog abierto', () => {
    showRefusal('No')
    expect(shown()).toEqual(['No', expect.objectContaining({ ...STAYS, style: { pointerEvents: 'auto' } })])
  })

  it('el id, el estilo y la duración de quien llama mandan', () => {
    showRefusal('No', { id: 'mine', style: { color: 'red' } })
    expect(shown()[1]).toMatchObject({ ...STAYS, id: 'mine', style: { color: 'red', pointerEvents: 'auto' } })
    showRefusal('No', { duration: 9 })
    expect(shown()[1]).toEqual({ duration: 9 })
    expect(toast.dismiss).not.toHaveBeenCalled()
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
    notifySaveFailure(failed(422, { message: 'No' }), 'No')
    expect(toast.error).toHaveBeenLastCalledWith('No', expect.objectContaining(STAYS))
    notifySaveFailure(failed(422, { errors: {} }), 'No')
    expect(toast.error).toHaveBeenLastCalledWith('No', expect.objectContaining(STAYS))
    notifySaveFailure(failed(422, { errors: { name: ['x'] } }), 'Revisa')
    expect(toast.error).toHaveBeenLastCalledWith('Revisa', { duration: 5000 })
  })
})
