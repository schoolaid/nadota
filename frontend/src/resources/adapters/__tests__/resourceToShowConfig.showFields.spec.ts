import { afterEach, describe, expect, it } from 'vitest'
import { resourceFieldToShowField } from '../resourceToShowConfig'
import { FieldType } from '@/modules/nadota/types/FieldType'
import { resetNadota } from '@/modules/nadota/runtime'
import { configureNadotaForTest } from '@/modules/nadota/runtime/testing'
import type { ResourceField } from '../../interfaces/ResourceField'

/** Un field del backend con `->component('FieldX')` sobre un tipo genérico. */
const field = {
  key: 'data',
  attribute: 'data',
  label: 'Datos',
  type: 'text',
  component: 'FieldX',
  value: { a: 1 },
  props: {},
} as unknown as ResourceField

afterEach(() => resetNadota())

describe('fields del detalle con componente propio (showFields de createNadota)', () => {
  it('un nombre registrado por la app se pinta con su componente', () => {
    configureNadotaForTest({ showFields: { FieldX: '/src/modules/x/components/FieldX.vue' } })
    const config = resourceFieldToShowField(field)
    expect(config.type).toBe(FieldType.CUSTOM_COMPONENT)
    expect(config.componentProps).toMatchObject({
      isCustomField: true,
      componentPath: '/src/modules/x/components/FieldX.vue',
    })
  })

  it('sin registro, el field sale por su tipo', () => {
    configureNadotaForTest()
    const config = resourceFieldToShowField(field)
    expect(config.type).not.toBe(FieldType.CUSTOM_COMPONENT)
    expect(config.componentProps).not.toHaveProperty('componentPath')
  })
})
