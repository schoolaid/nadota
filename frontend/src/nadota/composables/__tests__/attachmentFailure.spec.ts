import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, effectScope } from 'vue'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'

const toastError = vi.hoisted(() => vi.fn())
vi.mock('vue-sonner', () => ({ toast: { error: toastError, success: vi.fn(), dismiss: vi.fn() } }))

import { AttachmentService } from '../../services/AttachmentService'
import { useAttachment } from '../useAttachment'
import { configureNadotaForTest } from '../../runtime/testing'
import { resetNadota } from '../../runtime'

const refusal = Object.assign(new Error('Request failed with status code 422'), {
  isAxiosError: true,
  response: { status: 422, data: { message: 'El grupo está lleno.' } },
})

/** Crea el composable dentro de una app con vue-query, como lo usa la app. */
function attachment() {
  const app = createApp({})
  app.use(VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { mutations: { retry: false } } }) })
  return app.runWithContext(() => effectScope().run(() => useAttachment({ urls: { attach: '/a', detach: '/d', sync: '/s' }, fieldKey: 'students' }))!)
}

afterEach(() => {
  resetNadota()
  toastError.mockReset()
  vi.restoreAllMocks()
})

// Agregar, separar o sincronizar: si el servidor no quiso, el aviso se queda hasta que lo cierren.
describe.each(['attach', 'detach', 'sync'] as const)('%s', (operation) => {
  it('un rechazo se queda, con su motivo', async () => {
    configureNadotaForTest()
    vi.spyOn(AttachmentService, operation).mockRejectedValue(refusal)

    await expect(attachment()[operation]([1])).rejects.toBeTruthy()

    expect(toastError).toHaveBeenCalledExactlyOnceWith(
      expect.any(String),
      expect.objectContaining({ duration: Infinity, closeButton: true, description: 'El grupo está lleno.' }),
    )
  })
})
