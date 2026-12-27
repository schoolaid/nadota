import { describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@tanstack/vue-query', () => ({ useQueryClient: () => ({ invalidateQueries: vi.fn() }) }))
vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-i18n')>()),
  useI18n: () => ({ t: (key: string) => key }),
}))
const toastError = vi.fn()
vi.mock('vue-sonner', () => ({ toast: { success: vi.fn(), error: (...args: unknown[]) => toastError(...args), dismiss: vi.fn() } }))

import { afterEach } from 'vitest'
import { useShowCrudActions } from '../useShowCrudActions'
import { configureNadotaForTest } from '../../../../runtime/testing'
import { resetNadota } from '../../../../runtime'
import type { ShowViewConfig } from '../../../../types/ShowViewConfig'

type Row = { id: number; name: string; deletedAt: string | null; permissions: { restore: boolean } }

describe('restaurar desde la ficha', () => {
  it('onRestoreSuccess recibe el registro que devolvió el servidor', async () => {
    const onRestoreSuccess = vi.fn()
    const item: Row = { id: 4, name: 'Vieja', deletedAt: '2026-12-01', permissions: { restore: true } }
    const restore = vi.fn().mockResolvedValue({ data: { data: { id: 4, name: 'Restaurada', deletedAt: null } } })
    const { restoreAction } = useShowCrudActions<Row>({
      repository: computed(() => ({ restore, queryKey: () => ['rows'], modelKey: () => 'rows' }) as never),
      item: ref(item),
      config: computed(() => ({ crudActions: { restore: true, callbacks: { onRestoreSuccess } } }) as unknown as ShowViewConfig<Row>),
      refetch: vi.fn(),
    })

    await restoreAction.value!.handler(item)

    expect(restore).toHaveBeenCalledWith(4)
    expect(onRestoreSuccess).toHaveBeenCalledWith(item, { id: 4, name: 'Restaurada', deletedAt: null })
  })
})

afterEach(() => {
  resetNadota()
  toastError.mockReset()
})

/** Un error de axios con su respuesta, como lo rechaza el cliente HTTP. */
function failure(status: number, data: unknown) {
  return Object.assign(new Error(`Request failed with status code ${status}`), { isAxiosError: true, response: { status, data } })
}

function crud(repository: Record<string, unknown>, item: Row) {
  return useShowCrudActions<Row>({
    repository: computed(() => ({ queryKey: () => ['rows'], modelKey: () => 'rows', ...repository }) as never),
    item: ref(item),
    config: computed(() => ({ crudActions: { delete: true, restore: true, forceDelete: true } }) as unknown as ShowViewConfig<Row>),
    refetch: vi.fn(),
  })
}

describe('una negativa al borrar o restaurar desde la ficha', () => {
  const alive: Row = { id: 4, name: 'Emisor', deletedAt: null, permissions: { restore: true, delete: true } as never }
  const deleted: Row = { ...alive, deletedAt: '2026-12-01', permissions: { restore: true, forceDelete: true } as never }
  const stays = { duration: Infinity, closeButton: true }
  const reason = 'Este es el emisor de facturas por defecto; primero elige otro emisor por defecto'

  it('borrar: el aviso se queda y trae el motivo del 422, no «Request failed with status code 422»', async () => {
    configureNadotaForTest()
    const { deleteAction } = crud({ delete: vi.fn().mockRejectedValue(failure(422, { message: reason })) }, alive)

    await deleteAction.value!.handler(alive)

    expect(toastError).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ ...stays, description: reason }))
  })

  it('restaurar y borrar definitivo: igual', async () => {
    configureNadotaForTest()
    const rejected = vi.fn().mockRejectedValue(failure(422, { message: reason }))
    const { restoreAction, forceDeleteAction } = crud({ restore: rejected, forceDelete: rejected }, deleted)

    await restoreAction.value!.handler(deleted)
    await forceDeleteAction.value!.handler(deleted)

    expect(toastError).toHaveBeenCalledTimes(2)
    for (const call of toastError.mock.calls) expect(call[1]).toEqual(expect.objectContaining({ ...stays, description: reason }))
  })

  it('un 500 nunca muestra su texto: va el genérico', async () => {
    configureNadotaForTest()
    const { deleteAction } = crud({ delete: vi.fn().mockRejectedValue(failure(500, { message: 'SQLSTATE[23000] market_demo' })) }, alive)

    await deleteAction.value!.handler(alive)

    const description = toastError.mock.calls[0][1].description as string
    expect(description).not.toContain('SQLSTATE')
    expect(description).not.toContain('status code')
  })
})
