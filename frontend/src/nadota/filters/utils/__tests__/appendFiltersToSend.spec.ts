import { describe, expect, it } from 'vitest'
import { appendFiltersToSend } from '../filterHelpers'

describe('appendFiltersToSend', () => {
  it('suma a la URL los filtros con valor', () => {
    expect(appendFiltersToSend('/opts', ['category_id', 'branch_id'], { category_id: 3, branch_id: '' })).toBe(
      '/opts?category_id=3',
    )
    expect(appendFiltersToSend('/opts?per_page=20', ['a', 'b'], { a: 1, b: 'x' })).toBe('/opts?per_page=20&a=1&b=x')
  })

  it('sin ningún valor devuelve null', () => {
    expect(appendFiltersToSend('/opts', ['a'], { a: null })).toBeNull()
  })
})
