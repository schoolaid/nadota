import { describe, expect, it } from 'vitest'
import { multiImageItems } from '../multiImageItems'

describe('multiImageItems', () => {
  it('pinta las imágenes que trae resolve() del paquete', () => {
    expect(
      multiImageItems(
        [
          { path: 'uploads/a.jpg', name: 'a.jpg', url: 'https://cdn/a.jpg' },
          { path: 'uploads/b.png', url: 'https://cdn/b.png' },
        ],
        'Fotos',
      ),
    ).toEqual([
      { url: 'https://cdn/a.jpg', alt: 'a.jpg' },
      { url: 'https://cdn/b.png', alt: 'uploads/b.png' },
    ])
  })

  it('sin nombre ni ruta usa el respaldo', () => {
    expect(multiImageItems([{ url: 'https://cdn/c.webp' }], 'Fotos')).toEqual([{ url: 'https://cdn/c.webp', alt: 'Fotos' }])
  })

  it('ignora lo que no es una lista o no trae url', () => {
    expect(multiImageItems(null, 'x')).toEqual([])
    expect(multiImageItems('uploads/a.jpg', 'x')).toEqual([])
    expect(multiImageItems(['uploads/a.jpg', { path: 'p' }, null, { url: '' }], 'x')).toEqual([])
  })
})
