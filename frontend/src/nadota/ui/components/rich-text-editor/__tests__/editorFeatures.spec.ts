import { describe, expect, it } from 'vitest'
import { editorFeatures } from '../editorFeatures'

// Las etiquetas de la descripción de un artículo de marketaid (`DESCRIPTION_HTML_TAGS` de
// `items/utils/richDescription`): una lista real con la que el editor se limita.
const DESCRIPTION_HTML_TAGS = ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'ul', 'ol', 'li', 'a', 'h3', 'h4', 'blockquote'] as const

describe('editorFeatures', () => {
  it('is the full editor without a tag list', () => {
    const features = editorFeatures(null)
    expect(features.restricted).toBe(false)
    expect(features.headingLevels).toEqual([1, 2, 3])
    expect(features.image && features.align && features.code).toBe(true)
  })

  it('offers only what RichTextHtml keeps', () => {
    expect(editorFeatures([...DESCRIPTION_HTML_TAGS])).toEqual({
      restricted: true,
      headingLevels: [3, 4],
      bold: true,
      italic: true,
      underline: true,
      strike: true,
      bulletList: true,
      orderedList: true,
      blockquote: true,
      code: false,
      horizontalRule: false,
      link: true,
      image: false,
      align: false,
    })
  })

  it('needs li for the lists and ignores case', () => {
    const features = editorFeatures(['P', 'UL', 'OL', 'IMG'])
    expect(features.bulletList).toBe(false)
    expect(features.orderedList).toBe(false)
    expect(features.image).toBe(true)
  })
})
