// @vitest-environment jsdom
import { createApp, h, nextTick, ref, type Component } from 'vue'
import { createI18n } from 'vue-i18n'
import { afterEach, describe, expect, it } from 'vitest'
import { DialogDescription, DialogRoot, DialogTitle } from 'reka-ui'
import DialogContent from '../DialogContent.vue'
import DialogScrollContent from '../DialogScrollContent.vue'
import SheetContent from '../../sheet/SheetContent.vue'

const wait = () => new Promise((resolve) => setTimeout(resolve, 20))
let unmount = () => {}
afterEach(() => {
  unmount()
  document.body.innerHTML = ''
})

async function openWith(content: Component) {
  document.body.innerHTML = '<div id="app"></div><p id="page"></p><ol data-sonner-toaster><button id="close-notice"></button></ol>'
  const open = ref(true)
  const app = createApp(() =>
    h(DialogRoot, { open: open.value, 'onUpdate:open': (value: boolean) => (open.value = value) }, () =>
      h(content, null, () => [h(DialogTitle, () => 't'), h(DialogDescription, () => 'd')]),
    ),
  )
  app.use(createI18n({ legacy: false, locale: 'es', messages: { es: {} }, missingWarn: false, fallbackWarn: false }))
  app.mount('#app')
  unmount = () => app.unmount()
  await nextTick()
  await wait()
  return open
}

async function press(selector: string) {
  const event = new MouseEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 })
  document.querySelector(selector)!.dispatchEvent(event)
  await wait()
}

// Un aviso que se queda se cierra a mano: hacerlo no puede cerrar el dialog y perder lo escrito.
describe.each([
  ['DialogContent', DialogContent],
  ['DialogScrollContent', DialogScrollContent],
  ['SheetContent', SheetContent],
] as [string, Component][])('%s', (_name, content) => {
  it('cerrar un aviso no cierra el dialog; un clic en la página, sí', async () => {
    const open = await openWith(content)
    await press('#close-notice')
    expect(open.value).toBe(true)
    // jsdom no mide: con offset 0 el clic no cuenta como la barra de scroll de DialogScrollContent.
    await press('#page')
    expect(open.value).toBe(false)
  })
})
