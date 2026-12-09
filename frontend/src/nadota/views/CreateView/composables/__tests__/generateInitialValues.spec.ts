import { describe, expect, it } from 'vitest'
import { FieldType } from '@/modules/nadota/types/FieldType'
import type { FormFieldConfig } from '../../../../types/CreateViewConfig'
import { generateInitialValues } from '../useCreateForm'

function belongsToField(value: unknown, overrides: Partial<FormFieldConfig> = {}): FormFieldConfig {
  return {
    id: 'plan_id',
    key: 'plan_id',
    label: 'Plan',
    type: FieldType.BELONGS_TO,
    value: value as FormFieldConfig['value'],
    ...overrides,
  }
}

describe('generateInitialValues — belongsTo', () => {
  /**
   * Regresión: `resourceFieldToFormField` ya aplana `{id, key, label}` a la
   * clave antes de llegar acá, así que el valor entra como escalar. La rama
   * pedía un objeto con `key` y, al no encontrarlo, caía a `defaultValue` y
   * arrancaba el formulario en null. Solo se rescataba porque FieldBelongsTo
   * re-emite su valor al montar.
   */
  it('acepta el valor ya aplanado a escalar', () => {
    expect(generateInitialValues([belongsToField(12)])).toEqual({ plan_id: 12 })
  })

  it('acepta la forma cruda del API con key', () => {
    const value = { id: 12, key: 12, label: 'Combinado Jazz', resource: 'plan' }

    expect(generateInitialValues([belongsToField(value)])).toEqual({ plan_id: 12 })
  })

  /**
   * `BelongsTo::formatBasic()` del backend (relación sin resource Nadota)
   * devuelve `id` sin `key`.
   */
  it('acepta la forma sin key, cayendo a id', () => {
    const value = { id: 12, label: 'Combinado Jazz', resource: null }

    expect(generateInitialValues([belongsToField(value)])).toEqual({ plan_id: 12 })
  })

  it('no convierte el id 0 en null', () => {
    expect(generateInitialValues([belongsToField({ key: 0, label: 'Cero' })])).toEqual({
      plan_id: 0,
    })
  })

  it('usa defaultValue cuando no hay valor', () => {
    expect(generateInitialValues([belongsToField(null, { defaultValue: 3 })])).toEqual({
      plan_id: 3,
    })
    expect(generateInitialValues([belongsToField(null)])).toEqual({ plan_id: null })
  })
})

describe('generateInitialValues — vecinos', () => {
  it('descompone morphTo en sus dos atributos', () => {
    const field: FormFieldConfig = {
      id: 'subscribable',
      key: 'subscribable',
      label: 'Cliente',
      type: FieldType.MORPH_TO,
      value: { type: 'student', key: 3013, label: 'Juan' } as FormFieldConfig['value'],
      relation: {
        resource: 'student',
        typeAttribute: 'subscribable_type',
        idAttribute: 'subscribable_id',
      },
    }

    expect(generateInitialValues([field])).toEqual({
      subscribable_type: 'student',
      subscribable_id: 3013,
    })
  })

  it('normaliza los booleanos', () => {
    const field: FormFieldConfig = {
      id: 'active',
      key: 'active',
      label: 'Activo',
      type: FieldType.CHECKBOX,
      value: 1 as FormFieldConfig['value'],
    }

    expect(generateInitialValues([field])).toEqual({ active: true })
  })
})
