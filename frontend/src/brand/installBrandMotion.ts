import { toast } from 'vue-sonner'
import { moveIcon } from './motion'

const CONTROLS = 'button, a, [role="button"], [role="menuitem"]'
const TRASH = 'svg.lucide-trash-2'
const REFRESH = 'svg.lucide-refresh-cw'
const DOWNLOAD = 'svg.lucide-download'
const SEND = 'svg.lucide-send'
const ICONS = [TRASH, REFRESH, DOWNLOAD, SEND]
const BUSY = '.animate-spin'
/** Una entrada del menú solo navega: su ícono se mueve al abrir el área, no al tocarla. */
const MENU = 'nav, [data-sidebar]'

/** Lo que se le da a un botón para mostrar que está trabajando. */
const GRACE = 60
const LIMIT = 120_000

const errorIds = () =>
  toast
    .getHistory()
    .filter(entry => 'type' in entry && entry.type === 'error')
    .map(entry => entry.id)

/** Una vuelta entera, y otra mientras la lista siga cargando: así nunca se corta a medias. */
const turn = (svg: SVGElement) => {
  const [animation] = moveIcon(svg)
  if (!animation) return
  animation.onfinish = () => {
    if (svg.isConnected && svg.matches(BUSY)) turn(svg)
  }
}

/**
 * Los íconos que contestan al clic en todo el panel, con un solo oyente. Borrar y refrescar se mueven al
 * tocarlos; descargar y enviar, cuando el botón terminó y no salió un error.
 */
export function installBrandMotion(): () => void {
  const waits = new Map<Element, () => void>()

  const moveWhenDone = (control: Element, icon: string) => {
    if (waits.has(control)) return
    const oldErrors = new Set(errorIds())
    let worked = control.querySelector(BUSY) !== null

    const move = () => {
      stop()
      const svg = control.querySelector<SVGElement>(icon)
      const failed = errorIds().some(id => !oldErrors.has(id))
      if (svg && control.isConnected && !failed) moveIcon(svg)
    }
    const observer = new MutationObserver(() => {
      if (control.querySelector(BUSY)) worked = true
      else if (worked && control.querySelector(icon)) {
        observer.disconnect()
        // el aviso de error puede salir un instante después de que vuelve el ícono
        timers.push(setTimeout(move, 0))
      }
    })
    const timers = [
      setTimeout(() => {
        if (worked) return
        // sin espera, un botón de enviar solo abrió la ventana: todavía no mandó nada
        if (icon === SEND && !control.matches('a[href]')) stop()
        else move()
      }, GRACE),
      setTimeout(() => stop(), LIMIT),
    ]
    const stop = () => {
      timers.forEach(clearTimeout)
      observer.disconnect()
      waits.delete(control)
    }

    observer.observe(control, { childList: true, subtree: true, attributeFilter: ['class'] })
    waits.set(control, stop)
  }

  const onClick = (event: MouseEvent) => {
    const control = (event.target as Element).closest?.(CONTROLS)
    const svg = [...(control?.querySelectorAll<SVGElement>(ICONS.join()) ?? [])].find(
      found => found.closest(CONTROLS) === control,
    )
    if (!control || !svg || control.closest(MENU)) return
    if (svg.matches(TRASH)) moveIcon(svg)
    else if (svg.matches(REFRESH)) turn(svg)
    else moveWhenDone(control, svg.matches(SEND) ? SEND : DOWNLOAD)
  }

  // en la bajada: muchos botones detienen el clic para que no le llegue a su fila
  document.addEventListener('click', onClick, true)
  return () => {
    document.removeEventListener('click', onClick, true)
    waits.forEach(stop => stop())
  }
}
