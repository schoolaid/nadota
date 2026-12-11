import { describe, expect, it } from 'vitest'
import { linkHref } from '../linkHref'

describe('linkHref', () => {
  it('deja como enlace http(s), mailto, tel y rutas relativas', () => {
    expect(linkHref('https://example.com/hook?a=1')).toBe('https://example.com/hook?a=1')
    expect(linkHref('http://intersur.si')).toBe('http://intersur.si')
    expect(linkHref('  https://example.com  ')).toBe('https://example.com')
    expect(linkHref('mailto:soporte@example.com')).toBe('mailto:soporte@example.com')
    expect(linkHref('tel:+50212345678')).toBe('tel:+50212345678')
    expect(linkHref('/attachments/1/download')).toBe('/attachments/1/download')
  })

  it('no hace clicable lo que corre código o no es una dirección', () => {
    expect(linkHref('javascript:alert(1)')).toBeNull()
    expect(linkHref('  JavaScript:alert(1)')).toBeNull()
    expect(linkHref('java\tscript:alert(1)')).toBeNull()
    expect(linkHref('data:text/html,<script>alert(1)</script>')).toBeNull()
    expect(linkHref('vbscript:msgbox(1)')).toBeNull()
    expect(linkHref('')).toBeNull()
  })
})
