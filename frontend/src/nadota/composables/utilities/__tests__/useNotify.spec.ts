import { beforeEach, describe, expect, it, vi } from 'vitest'

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() }))
vi.mock('vue-sonner', () => ({ toast }))

import { useNotify } from '../useNotify'

beforeEach(() => Object.values(toast).forEach((fn) => fn.mockReset()))

// Mismas duraciones que `useSonner` de la app: el panel avisa igual que antes de la fase 1.
describe('useNotify', () => {
  it('error dura 5 s; éxito, info y aviso 4 s', () => {
    const notify = useNotify()
    notify.error('x')
    notify.success('x')
    notify.info('x')
    notify.warning('x')
    expect(toast.error).toHaveBeenCalledWith('x', { duration: 5000 })
    expect(toast.success).toHaveBeenCalledWith('x', { duration: 4000 })
    expect(toast.info).toHaveBeenCalledWith('x', { duration: 4000 })
    expect(toast.warning).toHaveBeenCalledWith('x', { duration: 4000 })
  })

  it('un texto largo, de cualquier tipo, se queda hasta que lo cierren', () => {
    const notify = useNotify()
    const long = 'x'.repeat(81)
    for (const type of ['success', 'info', 'warning', 'error'] as const) {
      notify[type](long)
      expect(toast[type]).toHaveBeenCalledWith(long, expect.objectContaining({ duration: Infinity, closeButton: true }))
    }
  })

  it('las opciones del llamador mandan', () => {
    useNotify().success('x', { duration: 1, description: 'd' })
    expect(toast.success).toHaveBeenCalledWith('x', { duration: 1, description: 'd' })
  })
})
