import { describe, expect, it } from 'vitest'
import { nextTick, ref } from 'vue'
import { FieldType } from '@/modules/nadota/types/FieldType'
import type { FieldConfig } from '@/modules/nadota/types/FieldConfig'
import { useDependencies, type FormValues } from '../useDependencies'

/**
 * Par `amount` / `percentage` como lo arma `ArrearResource`: cada uno se ve solo con el otro
 * vacío y se limpia cuando el otro cambia.
 */
function exclusiveFields(): FieldConfig[] {
  return [
    {
      id: 'amount',
      key: 'amount',
      label: 'Monto',
      type: FieldType.NUMBER,
      dependencies: {
        fields: ['percentage'],
        visibility: [{ field: 'percentage', operator: 'isEmpty' }],
        clearOnChange: true,
      },
    },
    {
      id: 'percentage',
      key: 'percentage',
      label: 'Porcentaje',
      type: FieldType.NUMBER,
      dependencies: {
        fields: ['amount'],
        visibility: [{ field: 'amount', operator: 'isEmpty' }],
        clearOnChange: true,
      },
    },
  ]
}

function mountDependencies(initial: FormValues) {
  const values = ref<FormValues>(initial)
  const deps = useDependencies(exclusiveFields(), values, {
    onClearValue: (key) => {
      values.value[key] = null
    },
  })
  deps.initializeFields()

  return { values, deps }
}

describe('useDependencies — clearOnChange', () => {
  /**
   * Regresión (moras, 2026-11-06): la carga del formulario de edición contaba como cambio de
   * cada campo (`percentage` pasaba de «no existe» a null) y vaciaba `amount`; el guardado
   * fallaba por `required_without:percentage` aunque la BD tenía el monto.
   */
  it('no limpia nada cuando los valores llegan ya hidratados', async () => {
    const { values, deps } = mountDependencies({ amount: 50, percentage: null })
    await nextTick()

    expect(values.value).toEqual({ amount: 50, percentage: null })
    expect(deps.isVisible('amount')).toBe(true)
    expect(deps.isVisible('percentage')).toBe(false)
  })

  it('no limpia nada cuando los valores se hidratan después de montar', async () => {
    const { values, deps } = mountDependencies({})
    await nextTick()

    values.value = { amount: 50, percentage: null }
    await nextTick()

    expect(values.value).toEqual({ amount: 50, percentage: null })
    expect(deps.isVisible('amount')).toBe(true)
    expect(deps.isVisible('percentage')).toBe(false)
  })

  it('sí limpia el dependiente cuando el usuario cambia un valor ya cargado', async () => {
    const { values, deps } = mountDependencies({ amount: null, percentage: null })
    await nextTick()

    values.value.percentage = 10
    await nextTick()

    expect(values.value.amount).toBeNull()
    expect(deps.isVisible('amount')).toBe(false)
  })

  it('limpia el dependiente al cambiar de un valor a otro', async () => {
    const { values } = mountDependencies({ amount: 50, percentage: null })
    await nextTick()

    values.value.amount = 75
    await nextTick()

    expect(values.value).toEqual({ amount: 75, percentage: null })

    values.value.amount = null
    await nextTick()
    values.value.percentage = 5
    await nextTick()

    expect(values.value).toEqual({ amount: null, percentage: 5 })
  })
})
