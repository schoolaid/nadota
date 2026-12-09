import { afterEach, describe, expect, it, vi } from 'vitest'

const restore = vi.fn()

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn() }),
  useRoute: () => ({ params: { resourceName: 'stops' } }),
}))
vi.mock('@tanstack/vue-query', () => ({ useQueryClient: () => ({ invalidateQueries: vi.fn() }) }))
vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-i18n')>()),
  useI18n: () => ({ t: (key: string) => key }),
}))
vi.mock('@/modules/nadota/composables/utilities/useNotify', () => ({
  useNotify: () => ({ success: vi.fn(), error: vi.fn() }),
}))
vi.mock('@/modules/resources/infrastructure/ApiResourceManagerRepository', () => ({
  ApiResourceManagerRepository: { restore: (...args: unknown[]) => restore(...args) },
}))

import { resetNadota } from '@/modules/nadota/runtime'
import { configureNadotaForTest } from '@/modules/nadota/runtime/testing'
import type { Resource } from '@/modules/resources/interfaces/Resource'
import { useResourceIndexActions } from '../useResourceIndexActions'

afterEach(() => {
  resetNadota()
  restore.mockReset()
})

const restoreAction = () => useResourceIndexActions().rowActions.value.find((a) => a.id === 'restore')!

describe('restaurar desde el listado', () => {
  it('avisa a onSaved con el registro que devolvió el servidor', async () => {
    const onSaved = vi.fn()
    configureNadotaForTest({ onSaved })
    restore.mockResolvedValue({ message: 'ok', data: { id: 3, name: 'Parada 3' } })

    await restoreAction().handler({ id: 3 } as unknown as Resource)

    expect(restore).toHaveBeenCalledWith({ resourceName: 'stops', resourceId: 3, params: null })
    expect(onSaved).toHaveBeenCalledWith({ id: 3, name: 'Parada 3' }, { resourceName: 'stops', operation: 'restore' })
  })

  it('un restore que falla no avisa', async () => {
    const onSaved = vi.fn()
    configureNadotaForTest({ onSaved })
    restore.mockRejectedValue(new Error('422'))

    await expect(restoreAction().handler({ id: 3 } as unknown as Resource)).rejects.toThrow()
    expect(onSaved).not.toHaveBeenCalled()
  })

  it('la confirmación usa el texto propio del recurso, o el genérico', () => {
    configureNadotaForTest({ restoreConfirmText: { stops: () => 'Las asignaciones no vuelven' } })
    expect(restoreAction().confirm?.description).toBe('Las asignaciones no vuelven')

    configureNadotaForTest()
    expect(restoreAction().confirm?.description).toBe('resources.restoreResourceConfirmation')
  })
})
