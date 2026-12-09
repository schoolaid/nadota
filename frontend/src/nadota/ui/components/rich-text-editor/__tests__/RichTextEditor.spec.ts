// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import RichTextEditor from '../RichTextEditor.vue'

// Las etiquetas de la descripción de un artículo de marketaid (`DESCRIPTION_HTML_TAGS` de
// `items/utils/richDescription`): una lista real con la que el editor se limita.
const DESCRIPTION_HTML_TAGS = ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'ul', 'ol', 'li', 'a', 'h3', 'h4', 'blockquote'] as const

vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }))
vi.mock('@/modules/nadota/composables/utilities/useNotify', () => ({
  useNotify: () => ({ error: vi.fn(), promise: vi.fn(), success: vi.fn() }),
}))

enableAutoUnmount(afterEach)

async function mountEditor(props: Record<string, unknown>) {
  const wrapper = mount(RichTextEditor, { props, attachTo: document.body })
  await flushPromises()
  return wrapper
}

describe('RichTextEditor with allowedTags', () => {
  it('drops what the tag list does not keep from loaded content', async () => {
    const wrapper = await mountEditor({
      modelValue: '<h1>Título</h1><h3>Sub</h3><p style="text-align:center"><code>x</code> <a href="https://a.com">a</a></p><img src="https://a.com/x.png">',
      allowedTags: [...DESCRIPTION_HTML_TAGS],
    })
    const html = (wrapper.vm as unknown as { editor: { getHTML: () => string } }).editor.getHTML()
    expect(html).not.toMatch(/<h1|<img|<code|text-align/)
    expect(html).toContain('<h3>Sub</h3>')
    expect(html).toMatch(/<a [^>]*href="https:\/\/a.com"/)
  })

  it('shows fewer toolbar buttons than the full editor', async () => {
    const full = await mountEditor({ modelValue: '' })
    const limited = await mountEditor({ modelValue: '', allowedTags: [...DESCRIPTION_HTML_TAGS] })
    const count = (w: typeof full) => w.findAll('button').length
    // Completo: deshacer/rehacer 2 + títulos 3 + formato 4 + listas 2 + alineación 3 + cita/código 2 + enlace/imagen 2.
    expect(count(full)).toBe(18)
    // Limitado: deshacer/rehacer 2 + h3/h4 2 + formato 4 + listas 2 + cita 1 + enlace 1.
    expect(count(limited)).toBe(12)
  })
})
