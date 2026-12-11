// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { htmlToPlainText } from '../htmlToPlainText'

describe('htmlToPlainText', () => {
  afterEach(() => {
    delete (window as unknown as Record<string, unknown>).__xss
    vi.restoreAllMocks()
  })

  it('devuelve el texto sin tags', () => {
    expect(htmlToPlainText('<p>Hola <strong>mundo</strong></p>')).toBe('Hola mundo')
  })

  it('decodifica entidades', () => {
    expect(htmlToPlainText('Caf&eacute; &amp; t&eacute;')).toBe('Café & té')
  })

  it('una cadena vacía da cadena vacía', () => {
    expect(htmlToPlainText('')).toBe('')
  })

  // jsdom no carga imágenes, así que un `onerror` no se dispara aquí ni con el código viejo: lo que se
  // vigila es que el HTML no se arme en el documento de la página (ahí Chromium sí lo dispara).
  it('no crea elementos en el documento de la página', () => {
    const createElement = vi.spyOn(document, 'createElement')
    htmlToPlainText('<img src="x" onerror="window.__xss = true"><p>texto</p>')
    expect(createElement).not.toHaveBeenCalled()
  })

  it('no devuelve el contenido de los scripts', () => {
    expect(htmlToPlainText('<p>visible</p><script>window.__xss = true</script>')).toBe('visible')
  })
})
