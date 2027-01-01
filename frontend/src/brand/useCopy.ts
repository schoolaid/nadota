import { onScopeDispose, readonly, ref, type Ref } from 'vue'

/** Cuánto se queda el check en el lugar del ícono de copiar. */
const SHOWN = 1300

/** Para http y para cuando el navegador no da permiso. */
function copyTheOldWay(text: string): boolean {
  const focused = document.activeElement as HTMLElement | null
  const field = document.createElement('textarea')
  field.value = text
  field.style.cssText = 'position:fixed;top:0;opacity:0'
  // junto a lo que tiene el foco: una ventana abierta no deja que el foco salga de ella
  const home = (focused !== document.body && focused?.parentElement) || document.body
  home.append(field)
  field.focus({ preventScroll: true })
  field.select()
  try {
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    field.remove()
    focused?.focus({ preventScroll: true })
  }
}

/**
 * Copiar y saber si de verdad se copió:
 * `<Check v-if="copied" class="brand-draw" /><Copy v-else />`.
 */
export function useCopy(): { copied: Readonly<Ref<boolean>>; copy: (text: string) => Promise<boolean> } {
  const copied = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined

  const copy = async (text: string) => {
    let done = true
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      done = copyTheOldWay(text)
    }
    clearTimeout(timer)
    copied.value = done
    if (done) timer = setTimeout(() => (copied.value = false), SHOWN)
    return done
  }

  onScopeDispose(() => clearTimeout(timer))
  return { copied: readonly(copied), copy }
}
