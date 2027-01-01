// @vitest-environment jsdom
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { Download, LoaderCircle, Pencil, RefreshCw, Send, Trash2 } from 'lucide-vue-next'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type Component, h, nextTick, ref } from 'vue'
import { toast } from 'vue-sonner'
import { installBrandMotion } from '../installBrandMotion'
import { moveIcon } from '../motion'

vi.mock('../motion')

const turns: Partial<Animation>[] = []
const finishTurn = () => turns.at(-1)?.onfinish?.call({} as Animation, {} as AnimationPlaybackEvent)

/** El control con su ícono; mientras trabaja lo cambia por el spinner, como hacen los paneles. */
const button = (icon: Component, tag: 'button' | 'a' = 'button', props = {}) => {
  const busy = ref(false)
  const wrapper = mount(
    {
      render: () =>
        h(tag, { ...(tag === 'a' ? { href: '#' } : {}), ...props }, [
          busy.value ? h(LoaderCircle, { class: 'animate-spin' }) : h(icon),
        ]),
    },
    { attachTo: document.body },
  )
  return {
    busy,
    el: wrapper.element as HTMLElement,
    unmount: () => wrapper.unmount(),
    setSpinner: async (on: boolean) => {
      busy.value = on
      await vi.advanceTimersByTimeAsync(0)
    },
  }
}

describe('installBrandMotion', () => {
  let uninstall: () => void

  beforeEach(() => {
    vi.useFakeTimers()
    turns.length = 0
    vi.mocked(moveIcon).mockReset().mockImplementation(() => {
      const turn: Partial<Animation> = {}
      turns.push(turn)
      return [turn as Animation]
    })
    uninstall = installBrandMotion()
  })
  afterEach(() => {
    uninstall()
    vi.useRealTimers()
  })
  enableAutoUnmount(afterEach)

  it('borrar se mueve con el clic, aunque se toque el trazo del ícono', () => {
    const { el } = button(Trash2)
    el.querySelector('path')!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(moveIcon).toHaveBeenCalledOnce()
  })

  it('descargar sin espera se mueve enseguida', async () => {
    button(Download).el.click()
    await vi.advanceTimersByTimeAsync(60)
    expect(moveIcon).toHaveBeenCalledOnce()
  })

  it('descargar con espera se mueve cuando el ícono vuelve', async () => {
    const { el, setSpinner } = button(Download)
    el.click()
    await setSpinner(true)
    await vi.advanceTimersByTimeAsync(5_000)
    expect(moveIcon).not.toHaveBeenCalled()
    await setSpinner(false)
    expect(moveIcon).toHaveBeenCalledWith(el.querySelector('svg.lucide-download'))
  })

  // un botón sin espera solo abrió la ventana de enviar; un enlace sí manda
  it.each([['button', 0], ['a', 1]] as const)('enviar sin espera, en un <%s>: %i movimientos', async (tag, times) => {
    button(Send, tag).el.click()
    await vi.advanceTimersByTimeAsync(60)
    expect(moveIcon).toHaveBeenCalledTimes(times)
  })

  it('si contestó casi al instante, también cuenta como enviado', async () => {
    const { el, setSpinner } = button(Send)
    el.click()
    await setSpinner(true)
    await setSpinner(false)
    expect(moveIcon).toHaveBeenCalledOnce()
  })

  it('si mientras tanto salió un error, no dice «listo»', async () => {
    const { el, setSpinner } = button(Send)
    el.click()
    await setSpinner(true)
    toast.error('No se pudo enviar')
    await setSpinner(false)
    await vi.advanceTimersByTimeAsync(100)
    expect(moveIcon).not.toHaveBeenCalled()
  })

  it('tampoco si el error sale un instante después de que vuelve el ícono', async () => {
    const { busy, el, setSpinner } = button(Send)
    el.click()
    await setSpinner(true)
    busy.value = false
    await nextTick()
    toast.error('No se pudo enviar')
    await vi.advanceTimersByTimeAsync(100)
    expect(moveIcon).not.toHaveBeenCalled()
  })

  it('un error de antes del clic no cuenta', async () => {
    toast.error('Uno viejo')
    button(Download).el.click()
    await vi.advanceTimersByTimeAsync(60)
    expect(moveIcon).toHaveBeenCalledOnce()
  })

  it('si el botón desaparece mientras trabaja, no pasa nada', async () => {
    const { el, setSpinner, unmount } = button(Download)
    el.click()
    await setSpinner(true)
    unmount()
    await vi.advanceTimersByTimeAsync(120_000)
    expect(moveIcon).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('dos clics seguidos esperan una sola vez', async () => {
    const { el } = button(Download)
    el.click()
    el.click()
    await vi.advanceTimersByTimeAsync(60)
    expect(moveIcon).toHaveBeenCalledOnce()
  })

  it('refrescar sigue dando vueltas mientras la lista carga', () => {
    const { el } = button(RefreshCw)
    const svg = el.querySelector('svg')!
    svg.classList.add('animate-spin')
    el.click()
    finishTurn()
    expect(moveIcon).toHaveBeenCalledTimes(2)
    svg.classList.remove('animate-spin')
    finishTurn()
    expect(moveIcon).toHaveBeenCalledTimes(2)
  })

  it('refrescar deja de girar si el botón ya no está', () => {
    const { el, unmount } = button(RefreshCw)
    el.querySelector('svg')!.classList.add('animate-spin')
    el.click()
    unmount()
    finishTurn()
    expect(moveIcon).toHaveBeenCalledOnce()
  })

  it('un botón que detiene el clic para que no le llegue a su fila también se mueve', () => {
    button(Trash2, 'button', { onClick: (event: Event) => event.stopPropagation() }).el.click()
    expect(moveIcon).toHaveBeenCalledOnce()
  })

  it('tocar una tarjeta no mueve el ícono del botón que lleva adentro', () => {
    const card = mount(
      { render: () => h('div', { role: 'button' }, [h('p', 'Plan anual'), h('button', [h(Trash2)])]) },
      { attachTo: document.body },
    )
    card.get('p').element.click()
    expect(moveIcon).not.toHaveBeenCalled()
  })

  it.each([
    ['el de escritorio', '<nav></nav>'],
    ['el del teléfono y el clásico', '<div data-sidebar="menu"></div>'],
  ])('una entrada del menú no contesta al clic: su ícono solo se mueve al abrir el área (%s)', async (_, html) => {
    const menu = document.createRange().createContextualFragment(html).firstElementChild!
    document.body.append(menu)
    for (const icon of [RefreshCw, Send, Download, Trash2]) {
      const { el } = button(icon, 'a')
      menu.append(el)
      el.click()
      await vi.advanceTimersByTimeAsync(1000)
    }
    menu.remove()
    expect(moveIcon).not.toHaveBeenCalled()
  })

  it('un clic fuera de un botón, o en otro ícono, no mueve nada; y se puede quitar', () => {
    document.body.click()
    button(Pencil).el.click()
    uninstall()
    button(Trash2).el.click()
    expect(moveIcon).not.toHaveBeenCalled()
  })

  it('al quitarlo no deja esperas a medias', async () => {
    const { el, setSpinner } = button(Download)
    el.click()
    await setSpinner(true)
    uninstall()
    expect(vi.getTimerCount()).toBe(0)
  })
})
