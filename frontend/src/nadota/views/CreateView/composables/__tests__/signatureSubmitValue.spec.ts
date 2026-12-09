import { describe, expect, it } from 'vitest'
import { signatureSubmitValue } from '../signatureSubmitValue'

const saved = { type: 'file', path: 'signatures/a.png', url: 'https://s3/a.png?sig' }
const drawn = 'data:image/png;base64,AAAA'

describe('signatureSubmitValue (Signature-2 con el paquete nuevo)', () => {
  it('una firma nueva va tal cual', () => {
    expect(signatureSubmitValue(drawn, null)).toBe(drawn)
    expect(signatureSubmitValue(drawn, saved)).toBe(drawn)
  })

  it('sin tocar no se manda (ni lo guardado ni vacío, que borraría)', () => {
    expect(signatureSubmitValue(saved, saved)).toBeUndefined()
    expect(signatureSubmitValue(drawn, drawn)).toBeUndefined()
    expect(signatureSubmitValue(null, null)).toBeUndefined()
  })

  it('quitar la guardada manda clear', () => {
    expect(signatureSubmitValue(null, saved)).toBe('clear')
    expect(signatureSubmitValue('', saved)).toBe('clear')
  })
})
