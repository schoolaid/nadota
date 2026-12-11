import { describe, expect, it } from 'vitest'
import { resourcePagination } from '../resourcePagination'

describe('resourcePagination (HTTP-002: el paquete solo acepta allowedPerPage)', () => {
  it('usa el perPage y las opciones del recurso', () => {
    expect(resourcePagination({ perPage: 20, allowedPerPage: [10, 20, 50, 100] })).toEqual({
      perPage: 20,
      perPageOptions: [10, 20, 50, 100],
    })
  })

  it('si el perPage del recurso no está en las opciones, lo agrega en orden', () => {
    expect(resourcePagination({ perPage: 15, allowedPerPage: [10, 20, 50] })).toEqual({
      perPage: 15,
      perPageOptions: [10, 15, 20, 50],
    })
  })

  it('sin datos del recurso, deja los defaults de IndexView', () => {
    expect(resourcePagination(null)).toEqual({})
    expect(resourcePagination({ perPage: 0, allowedPerPage: [] })).toEqual({})
  })
})
