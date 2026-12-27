// @vitest-environment jsdom
/** Una imagen que el servidor no acepta: el dialog se cierra, así que el aviso se queda hasta que lo cierren. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'

enableAutoUnmount(afterEach)

const toastError = vi.hoisted(() => vi.fn())
const upload = vi.hoisted(() => vi.fn())
vi.mock('vue-sonner', () => ({ toast: { error: toastError, success: vi.fn(), dismiss: vi.fn() } }))
vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }))
vi.mock('../imageUpload', () => ({ uploadImage: upload, uploadImageFromUrl: upload, validateImage: () => ({ valid: true }) }))

import RichTextEditorDialogs from '../RichTextEditorDialogs.vue'

const refusal = Object.assign(new Error('x'), { response: { status: 422, data: { message: 'La imagen es muy grande.' } } })

async function openDialog() {
  const wrapper = mount(RichTextEditorDialogs, {
    props: { editor: {} as never },
    global: { mocks: { $t: (key: string) => key } },
    attachTo: document.body,
  })
  ;(wrapper.vm as unknown as { openImageDialog: () => void }).openImageDialog()
  await flushPromises()
}

const fill = {
  archivo: () => {
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!
    Object.defineProperty(input, 'files', { value: [new File(['x'], 'x.png', { type: 'image/png' })] })
    input.dispatchEvent(new Event('change'))
  },
  enlace: () => {
    const input = document.querySelector<HTMLInputElement>('input:not([type="file"])')!
    input.value = 'https://example.com/x.png'
    input.dispatchEvent(new Event('input'))
  },
}

async function insert() {
  await flushPromises()
  const button = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('insertAction'))!
  button.click()
  await flushPromises()
}

beforeEach(() => toastError.mockReset())

describe.each(['archivo', 'enlace'] as const)('subir una imagen desde un %s', (from) => {
  it.each([
    ['con un error', () => upload.mockRejectedValue(refusal)],
    ['con success: false', () => upload.mockResolvedValue({ success: false, message: 'La imagen es muy grande.', data: {} })],
  ])('si el servidor la rechaza %s, el aviso se queda', async (_name, answer) => {
    answer()
    await openDialog()
    fill[from]()
    await insert()
    expect(toastError).toHaveBeenCalledExactlyOnceWith('La imagen es muy grande.', expect.objectContaining({ duration: Infinity, closeButton: true }))
  })
})
