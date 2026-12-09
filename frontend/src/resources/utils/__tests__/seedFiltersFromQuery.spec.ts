import { describe, expect, it } from 'vitest'
import type { DynamicFiltersConfig } from '@/modules/nadota/filters'
import { seedFiltersFromQuery } from '../seedFiltersFromQuery'

const config = (fields: Record<string, unknown>[]) => ({ fields }) as unknown as DynamicFiltersConfig

describe('seedFiltersFromQuery', () => {
  it('sin config todavía no hay nada que sembrar', () => {
    expect(seedFiltersFromQuery(null, { event_id: '4' })).toBeNull()
  })

  it('una config sin campos (los filtros aún no llegaron) no cuenta como lista', () => {
    // Pasa en la primera vuelta: el adapter arma la config antes de que responda
    // `resource/filters`. Si esto se tomara como "sembrado", el filtro de la URL se perdía.
    expect(seedFiltersFromQuery(config([]), { event_id: '4' })).toBeNull()
  })

  it('siembra solo las keys que el recurso declara como filtro', () => {
    const result = seedFiltersFromQuery(config([{ key: 'event_id' }, { key: 'code' }]), {
      event_id: '4',
      page: '2',
      sort: 'id',
    })

    expect(result).toEqual({ event_id: '4' })
  })

  it('acepta las keys de rango (keyFrom/keyTo)', () => {
    const result = seedFiltersFromQuery(config([{ key: 'created', keyFrom: 'created_from', keyTo: 'created_to' }]), {
      created_from: '2026-10-01',
    })

    expect(result).toEqual({ created_from: '2026-10-01' })
  })

  it('con campos pero sin keys en la URL devuelve vacío (ya está listo, no hay nada que aplicar)', () => {
    expect(seedFiltersFromQuery(config([{ key: 'event_id' }]), {})).toEqual({})
  })

  it('en un valor repetido descarta los nulos', () => {
    const result = seedFiltersFromQuery(config([{ key: 'status' }]), { status: ['active', null, 'voided'] })

    expect(result).toEqual({ status: ['active', 'voided'] })
  })
})
