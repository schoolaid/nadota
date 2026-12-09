import { describe, expect, it } from 'vitest'
import { convertResourceFiltersToDynamicFiltersConfig } from '../useResourceFiltersAdapter'
import type { ResourceFilter } from '@/modules/resources/interfaces/ResourceFilter'

/**
 * Descriptores de filtro del paquete nadota-auditoria (eeeb9dd), literales de su worker (FLT-001…029).
 */
const base = { value: '', props: {}, isRange: false } as const

function convert(filter: Partial<ResourceFilter>) {
  return convertResourceFiltersToDynamicFiltersConfig([{ ...base, options: [], ...filter } as ResourceFilter]).fields[0]
}

describe('filtros del paquete nadota-auditoria', () => {
  it('Status: FilterSelect con type status → filtro de estados con su color', () => {
    const field = convert({
      key: 'status',
      label: 'benefitMembershipPeriodResource.fields.status',
      component: 'FilterSelect',
      type: 'status',
      options: [
        { value: 'pending', label: 'benefitMembershipPeriodResource.options.status.pending', color: 'yellow' },
        { value: 'paid', label: 'benefitMembershipPeriodResource.options.status.paid', color: 'green' },
        { value: 'void', label: 'benefitMembershipPeriodResource.options.status.void', color: 'gray' },
      ] as ResourceFilter['options'],
      props: { translateLabels: false },
      filterKeys: { value: 'status' },
    })

    expect(field).toMatchObject({
      key: 'status',
      type: 'status',
      options: [
        { value: 'pending', label: 'benefitMembershipPeriodResource.options.status.pending', color: 'warning' },
        { value: 'paid', label: 'benefitMembershipPeriodResource.options.status.paid', color: 'success' },
        { value: 'void', label: 'benefitMembershipPeriodResource.options.status.void', color: 'default' },
      ],
    })
  })

  it('una key repetida renombrada (status_2) filtra por su filterKeys', () => {
    const field = convert({
      key: 'status_2',
      label: 'Status Filter',
      component: 'FilterSelect',
      type: 'select',
      options: [{ value: 'a', label: 'A' }],
      filterKeys: { value: 'status_2' },
    })

    expect(field).toMatchObject({ key: 'status_2', type: 'select' })
  })

  it('rango con key renombrada (age_2) conserva las claves _from/_to del backend', () => {
    const field = convert({
      key: 'age_2',
      label: 'Age Range',
      component: 'FilterNumberRange',
      type: 'number',
      isRange: true,
      filterKeys: { from: 'age_from', to: 'age_to' },
    })

    expect(field).toMatchObject({ type: 'numberRange', keyFrom: 'age_from', keyTo: 'age_to' })
  })

  it('Exists: FilterBoolean con opciones Sí/No → select con true/false', () => {
    const field = convert({
      key: 'has_orders',
      label: 'Con órdenes',
      component: 'FilterBoolean',
      type: 'boolean',
      options: [
        { label: 'Sí', value: true },
        { label: 'No', value: false },
      ],
      filterKeys: { value: 'has_orders' },
    })

    expect(field).toMatchObject({ type: 'select', options: [{ label: 'Sí', value: true }, { label: 'No', value: false }] })
  })

  it('Currency: FilterNumber → número', () => {
    const field = convert({ key: 'amount', label: 'Monto', component: 'FilterNumber', type: 'currency', filterKeys: { value: 'amount' } })

    expect(field).toMatchObject({ key: 'amount', type: 'number' })
  })
})

describe('dynamicSelect múltiple', () => {
  it('pasa filtersToSend al select múltiple, igual que al simple', () => {
    const field = convert({
      key: 'product_id',
      label: 'Producto',
      type: 'dynamicSelect',
      props: { multiple: true, optionsUrl: '/nadota-api/products/options', dependsOn: ['category_id'], filtersToSend: ['category_id', 'branch_id'] },
    })

    expect(field).toMatchObject({
      type: 'selectAsyncMultiple',
      dependsOn: 'category_id',
      filtersToSend: ['category_id', 'branch_id'],
    })
  })
})

