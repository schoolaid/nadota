// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { sanitizeHtml } from '../sanitizeHtml'

describe('sanitizeHtml sin DOM', () => {
  it('falla cerrado: sin DOM no devuelve la entrada intacta', () => {
    expect(sanitizeHtml('<img src=x onerror="alert(1)">')).toBe('')
  })
})
