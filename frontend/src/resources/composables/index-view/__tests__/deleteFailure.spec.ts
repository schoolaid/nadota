import { afterEach, describe, expect, it, vi } from 'vitest'

const toastError = vi.hoisted(() => vi.fn())
const refuse = vi.hoisted(() => vi.fn())
vi.mock('vue-sonner', () => ({ toast: { error: toastError, success: vi.fn(), dismiss: vi.fn() } }))
vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn() }),
  useRoute: () => ({ params: { resourceName: 'stops' } }),
}))
vi.mock('@tanstack/vue-query', () => ({ useQueryClient: () => ({ invalidateQueries: vi.fn() }) }))
vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-i18n')>()),
  useI18n: () => ({ t: (key: string) => key }),
}))
vi.mock('@/modules/resources/infrastructure/ApiResourceManagerRepository', () => ({
  ApiResourceManagerRepository: { destroy: refuse, restore: refuse, destroyForce: refuse },
}))

import { resetNadota } from '@/modules/nadota/runtime'
import { configureNadotaForTest } from '@/modules/nadota/runtime/testing'
import type { Resource } from '@/modules/resources/interfaces/Resource'
import { useResourceIndexActions } from '../useResourceIndexActions'

afterEach(() => {
  resetNadota()
  toastError.mockReset()
})

// Desde el listado: si el servidor no quiso, el aviso se queda hasta que lo cierren.
describe.each(['delete', 'restore', 'force-delete'])('%s desde el listado', (id) => {
  it('un rechazo se queda, con su motivo', async () => {
    configureNadotaForTest()
    const error = Object.assign(new Error('x'), { response: { status: 422, data: { message: `No: ${id}` } } })
    refuse.mockRejectedValue(error)
    const action = useResourceIndexActions().rowActions.value.find((a) => a.id === id)!

    await expect(action.handler({ id: 3 } as unknown as Resource)).rejects.toBe(error)

    expect(toastError).toHaveBeenCalledExactlyOnceWith(`No: ${id}`, expect.objectContaining({ duration: Infinity, closeButton: true }))
  })
})
