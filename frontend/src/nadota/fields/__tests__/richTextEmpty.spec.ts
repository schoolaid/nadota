import { describe, expect, it } from 'vitest'
import { isRichTextEmpty } from '../richTextEmpty'

describe('isRichTextEmpty', () => {
  it('un editor vaciado está vacío', () => {
    for (const html of ['<p></p>', '<p>   </p><p></p>', '<p><br class="ProseMirror-trailingBreak"></p>', '<p>&nbsp;</p>', '<p> </p>', '']) {
      expect(isRichTextEmpty(html)).toBe(true)
    }
  })

  it('con texto o con una imagen no lo está', () => {
    for (const html of ['<p>Hola</p>', '<p></p><img src="https://x/a.png">', '<hr>', '<p>0</p>']) {
      expect(isRichTextEmpty(html)).toBe(false)
    }
  })
})
