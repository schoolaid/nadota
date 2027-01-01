// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, type EffectScope, type Ref } from 'vue'
import { useCopy } from '../useCopy'

const writeText = vi.fn()
let scope: EffectScope
let copied: Readonly<Ref<boolean>>
let copy: (text: string) => Promise<boolean>

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  scope = effectScope()
  ;({ copied, copy } = scope.run(useCopy)!)
})

afterEach(() => {
  scope.stop()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  writeText.mockReset()
  document.body.innerHTML = ''
  Reflect.deleteProperty(document, 'execCommand')
})

describe('useCopy', () => {
  it('copia, lo dice 1.3 s y vuelve', async () => {
    writeText.mockResolvedValue(undefined)
    expect(await copy('ABC-1')).toBe(true)
    expect(writeText).toHaveBeenCalledWith('ABC-1')
    expect(copied.value).toBe(true)
    vi.advanceTimersByTime(1299)
    expect(copied.value).toBe(true)
    vi.advanceTimersByTime(1)
    expect(copied.value).toBe(false)
  })

  it('copiar otra vez reinicia la cuenta', async () => {
    writeText.mockResolvedValue(undefined)
    await copy('a')
    vi.advanceTimersByTime(1000)
    await copy('b')
    vi.advanceTimersByTime(1000)
    expect(copied.value).toBe(true)
  })

  it('si el navegador no deja, prueba el modo viejo; si tampoco, dice que no', async () => {
    writeText.mockRejectedValue(new DOMException('no', 'NotAllowedError'))
    document.execCommand = vi.fn(() => true)
    expect(await copy('a')).toBe(true)
    vi.advanceTimersByTime(1300)
    document.execCommand = vi.fn(() => false)
    expect(await copy('a')).toBe(false)
    expect(copied.value).toBe(false)
    expect(document.querySelector('textarea')).toBeNull()
  })

  it('sin navigator.clipboard (http) no revienta', async () => {
    vi.stubGlobal('navigator', {})
    document.execCommand = vi.fn(() => false)
    expect(await copy('a')).toBe(false)
  })

  it('si la segunda vez no se pudo, el check de la primera se quita', async () => {
    writeText.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('no'))
    document.execCommand = vi.fn(() => false)
    await copy('a')
    await copy('b')
    expect(copied.value).toBe(false)
  })

  it('el modo viejo copia desde la ventana abierta y devuelve el foco al botón', async () => {
    document.body.innerHTML = '<div role="dialog"><button>Copiar</button></div>'
    const button = document.querySelector('button')!
    button.focus()
    vi.stubGlobal('navigator', {})
    let selected = ''
    document.execCommand = vi.fn(() => {
      const field = document.querySelector<HTMLTextAreaElement>('[role="dialog"] textarea')
      selected = field === document.activeElement ? field!.value : ''
      return true
    })
    expect(await copy('ABC-1')).toBe(true)
    expect(selected).toBe('ABC-1')
    expect(document.activeElement).toBe(button)
  })

  it('al irse de la pantalla no deja la cuenta corriendo', async () => {
    writeText.mockResolvedValue(undefined)
    await copy('a')
    scope.stop()
    expect(vi.getTimerCount()).toBe(0)
  })
})
