// @vitest-environment jsdom
/**
 * Al agregar a una relación, el aviso dice cuántos se agregaron. Si ya estaban todos, lo dice. Antes decía «undefined elemento(s)
 * agregado(s)»: el servidor contesta ese caso sin `count`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createI18n } from 'vue-i18n'
import { defineComponent } from 'vue'
import { toast } from 'vue-sonner'
import { createNadota, resetNadota } from '@/modules/nadota/runtime'
import { AttachmentService } from '../../services/AttachmentService'
import type { AttachResponse } from '../../types/AttachmentTypes'
import { useAttachment } from '../useAttachment'

vi.mock('vue-sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))

enableAutoUnmount(afterEach)
afterEach(() => resetNadota())
beforeEach(() => {
  vi.clearAllMocks()
})

async function add(answer: Partial<AttachResponse>, locale = 'es', showToasts = true) {
  vi.spyOn(AttachmentService, 'attach').mockResolvedValue({ success: true, message: '', attached: [], ...answer } as AttachResponse)
  const i18n = createI18n({ legacy: false, locale, messages: { es: {}, en: {} } })
  const onAttachSuccess = vi.fn()
  let attachment!: ReturnType<typeof useAttachment>
  mount(
    defineComponent({
      setup() {
        attachment = useAttachment({ urls: { attach: '/attach' }, fieldKey: 'courses', showToasts, onAttachSuccess })
        return () => null
      },
    }),
    { global: { plugins: [i18n, [VueQueryPlugin, { queryClient: new QueryClient() }], createNadota({ i18n, http: vi.fn() as never })] } },
  )
  await attachment.attach([1, 2])
  return onAttachSuccess
}

describe('useAttachment: el aviso al agregar', () => {
  it('dice cuántos se agregaron', async () => {
    await add({ attached: [1, 2], count: 2 })

    expect(toast.success).toHaveBeenCalledWith('Elementos agregados correctamente', { description: '2 elemento(s) agregado(s)' })
    expect(toast.info).not.toHaveBeenCalled()
  })

  it.each([
    ['un servidor anterior, sin `count`', {}, 'es', 'Ya estaban agregados'],
    ['el servidor de ahora', { count: 0 }, 'es', 'Ya estaban agregados'],
    ['en inglés', { count: 0 }, 'en', 'Already added'],
  ])('dice que ya estaban cuando no se agregó ninguno: %s', async (_, answer, locale, text) => {
    const onAttachSuccess = await add(answer, locale)

    expect(toast.info).toHaveBeenCalledExactlyOnceWith(text)
    expect(toast.success).not.toHaveBeenCalled()
    expect(onAttachSuccess).toHaveBeenCalledOnce()
  })

  it('cuenta los agregados si la respuesta no trae `count`', async () => {
    await add({ attached: [7] })

    expect(toast.success).toHaveBeenCalledWith('Elementos agregados correctamente', { description: '1 elemento(s) agregado(s)' })
  })

  it('no avisa nada con `showToasts` apagado', async () => {
    await add({ count: 0 }, 'es', false)

    expect(toast.info).not.toHaveBeenCalled()
    expect(toast.success).not.toHaveBeenCalled()
  })
})
