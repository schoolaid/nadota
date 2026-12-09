import { describe, expect, it } from 'vitest'
import { FieldType } from '@/modules/nadota/types/FieldType'
import type { FormFieldConfig } from '../../../../types/CreateViewConfig'
import { filterComponentField } from '../filterComponentField'

/**
 * `componentField` tal cual lo arma vee-validate: modelValue + los tres
 * handlers que leen `event.target.value` (`onInput`, `onChange`,
 * `onUpdate:modelValue`) + `onBlur` + `name`.
 */
function componentFieldStub(modelValue: unknown = null): Record<string, unknown> {
  return {
    name: 'plan_id',
    modelValue,
    onBlur: () => {},
    onInput: () => {},
    onChange: () => {},
    'onUpdate:modelValue': () => {},
  }
}

function fieldStub(type: FieldType, key = 'plan_id'): FormFieldConfig {
  return { id: key, key, label: key, type }
}

describe('filterComponentField', () => {
  it('no deja pasar ningún handler que lea event.target.value, para ningún tipo', () => {
    for (const type of Object.values(FieldType)) {
      const filtered = filterComponentField(componentFieldStub(), fieldStub(type), { values: {} })

      expect(filtered, `tipo ${type}`).not.toHaveProperty('onInput')
      expect(filtered, `tipo ${type}`).not.toHaveProperty('onChange')
      expect(filtered, `tipo ${type}`).not.toHaveProperty('onUpdate:modelValue')
    }
  })

  it('conserva onBlur para que vee-validate siga marcando touched', () => {
    for (const type of Object.values(FieldType)) {
      const filtered = filterComponentField(componentFieldStub(), fieldStub(type), { values: {} })

      expect(filtered.onBlur, `tipo ${type}`).toBeTypeOf('function')
    }
  })

  /**
   * Regresión: FieldBelongsTo monta un <input> de búsqueda que muestra la
   * ETIQUETA de la opción. Con `onInput`/`onChange` colgados de su root, el
   * `change` nativo que dispara el navegador al salir del campo escribía esa
   * etiqueta encima del id ya seleccionado, y el submit mandaba
   * `plan_id: "Combinado Jazz + Contempo - 4 veces por semana"`.
   */
  it('aísla belongsTo de los eventos nativos de su input de búsqueda', () => {
    const filtered = filterComponentField(componentFieldStub(), fieldStub(FieldType.BELONGS_TO), {
      values: { plan_id: 12 },
    })

    expect(filtered).toEqual({ modelValue: 12, onBlur: expect.any(Function) })
  })

  /**
   * Misma trampa: el <input> de FieldArray sirve para tipear el ítem nuevo,
   * mientras que el valor del campo es el array completo.
   */
  it('aísla array de los eventos nativos de su input de alta', () => {
    const filtered = filterComponentField(componentFieldStub(), fieldStub(FieldType.ARRAY, 'tags'), {
      values: { tags: ['a', 'b'] },
    })

    expect(filtered).toEqual({ modelValue: ['a', 'b'], onBlur: expect.any(Function) })
  })

  it('arma el modelValue de morphTo como {type, id} desde los dos atributos', () => {
    const field: FormFieldConfig = {
      ...fieldStub(FieldType.MORPH_TO, 'subscribable'),
      relation: {
        resource: 'student',
        typeAttribute: 'subscribable_type',
        idAttribute: 'subscribable_id',
      },
    }

    const filtered = filterComponentField(componentFieldStub(), field, {
      values: { subscribable_type: 'student', subscribable_id: 3013 },
    })

    expect(filtered.modelValue).toEqual({ type: 'student', id: 3013 })
  })

  it('deriva los atributos del morphTo desde la key cuando no vienen en la relación', () => {
    const filtered = filterComponentField(
      componentFieldStub(),
      fieldStub(FieldType.MORPH_TO, 'subscribable'),
      { values: { subscribable_type: 'team', subscribable_id: 7 } },
    )

    expect(filtered.modelValue).toEqual({ type: 'team', id: 7 })
  })

  it('normaliza belongsToMany a un array vacío cuando no hay valor', () => {
    const filtered = filterComponentField(
      componentFieldStub(),
      fieldStub(FieldType.BELONGS_TO_MANY, 'discounts'),
      { values: {} },
    )

    expect(filtered.modelValue).toEqual([])
  })

  it('normaliza keyValue a objeto cuando el valor no lo es', () => {
    const array = filterComponentField(componentFieldStub(), fieldStub(FieldType.KEY_VALUE, 'meta'), {
      values: { meta: ['no', 'es', 'objeto'] },
    })
    const objeto = filterComponentField(componentFieldStub(), fieldStub(FieldType.KEY_VALUE, 'meta'), {
      values: { meta: { a: 1 } },
    })

    expect(array.modelValue).toEqual({})
    expect(objeto.modelValue).toEqual({ a: 1 })
  })

  it('pasa el contexto del recurso a los campos custom', () => {
    const filtered = filterComponentField(
      componentFieldStub(),
      fieldStub(FieldType.CUSTOM, 'custom_fields'),
      { values: { custom_fields: 'x' }, resourceName: 'subscription', resourceId: 2536 },
    )

    expect(filtered).toMatchObject({
      modelValue: 'x',
      resourceName: 'subscription',
      resourceId: 2536,
      formValues: { custom_fields: 'x' },
    })
  })

  it('pasa formValues a los campos dinámicos', () => {
    const filtered = filterComponentField(
      componentFieldStub('algo'),
      fieldStub(FieldType.DYNAMIC, 'dynamic'),
      { values: { otro: 1 } },
    )

    expect(filtered.formValues).toEqual({ otro: 1 })
    expect(filtered.modelValue).toBe('algo')
  })

  /**
   * Los booleanos leen de `values` y no del `modelValue` del componentField:
   * este último no se refresca cuando el valor se setea con `setFieldValue`.
   */
  it('lee los booleanos desde values', () => {
    for (const type of [FieldType.CHECKBOX, FieldType.BOOLEAN]) {
      const filtered = filterComponentField(componentFieldStub(null), fieldStub(type, 'active'), {
        values: { active: true },
      })

      expect(filtered.modelValue, `tipo ${type}`).toBe(true)
    }
  })

  it('deja pasar el resto de los atributos en los campos simples', () => {
    const filtered = filterComponentField(componentFieldStub('Juan'), fieldStub(FieldType.TEXT, 'name'), {
      values: { name: 'Juan' },
    })

    expect(filtered).toEqual({
      name: 'plan_id',
      modelValue: 'Juan',
      onBlur: expect.any(Function),
    })
  })

  it('no muta el componentField recibido', () => {
    const componentField = componentFieldStub()

    filterComponentField(componentField, fieldStub(FieldType.BELONGS_TO), { values: {} })

    expect(Object.keys(componentField)).toContain('onInput')
    expect(Object.keys(componentField)).toContain('onChange')
  })
})
