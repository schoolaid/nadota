import { describe, expect, it } from 'vitest'
import { filterAllowedOptions, soleAllowedOption } from '../filterAllowedOptions'

describe('filterAllowedOptions', () => {
  const opts = [{ value: 'students' }, { value: 'families' }, { value: 'staff' }]

  it('sin lista permitida devuelve todas', () => {
    expect(filterAllowedOptions(opts, undefined)).toEqual(opts)
    expect(filterAllowedOptions(opts, [])).toEqual(opts)
  })

  it('filtra a las permitidas, comparando por string', () => {
    expect(filterAllowedOptions(opts, ['staff', 'students'])).toEqual([
      { value: 'students' },
      { value: 'staff' },
    ])
  })

  it('preserva el orden del catálogo, no el de la lista permitida', () => {
    expect(filterAllowedOptions(opts, ['staff', 'students']).map((o) => o.value)).toEqual([
      'students',
      'staff',
    ])
  })

  it('FAIL-OPEN: si la intersección es vacía devuelve todas', () => {
    // Una config que apunta a valores que ya no existen no puede dejar al usuario sin
    // poder elegir nada.
    expect(filterAllowedOptions(opts, ['borrado'])).toEqual(opts)
  })
})

describe('soleAllowedOption', () => {
  const opts = [{ value: 'students' }, { value: 'families' }, { value: 'staff' }]

  it('con un permitido vivo devuelve esa opción', () => {
    expect(soleAllowedOption(opts, ['staff'])).toEqual({ value: 'staff' })
  })

  it('compara por string (ids numéricos del catálogo vs strings de la config)', () => {
    expect(soleAllowedOption([{ value: 1 }, { value: 2 }], ['2'])).toEqual({ value: 2 })
  })

  it('con más de un permitido devuelve null', () => {
    expect(soleAllowedOption(opts, ['staff', 'students'])).toBeNull()
  })

  it('sin lista permitida devuelve null salvo que el catálogo tenga una sola opción', () => {
    expect(soleAllowedOption(opts, undefined)).toBeNull()
    expect(soleAllowedOption(opts, [])).toBeNull()
    // Contrato de la función pura. OJO: `CustomerSelector` NO llega a este caso — gatea la
    // llamada con `allowedCustomerModels?.length`, así que un tenant de un solo tipo sin filtro
    // configurado sigue viendo el campo (ver el comentario del componente).
    expect(soleAllowedOption([{ value: 'students' }], undefined)).toEqual({ value: 'students' })
  })

  it('un id que el catálogo ya no trae NO cuenta como único (fail-open)', () => {
    // Escenario (b) del bloqueante: la config mide 1 pero ese tipo se dio de baja. Si contáramos
    // el largo de la config, el selector se escondería sembrando una clave muerta y la pantalla
    // quedaría sin forma de crear la orden.
    expect(soleAllowedOption(opts, ['borrado'])).toBeNull()
  })

  it('catálogo vacío (todavía cargando) devuelve null', () => {
    expect(soleAllowedOption([], ['staff'])).toBeNull()
    expect(soleAllowedOption([], undefined)).toBeNull()
  })
})
