// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import es from '@/modules/nadota/locales/es/nadota-utils.json'
import FieldStatus from '../FieldStatus.vue'
import type { FieldConfig } from '../../../types/FieldConfig'
import { FieldType } from '../../../types/FieldType'

enableAutoUnmount(afterEach)

const i18n = () => createI18n({ legacy: false, locale: 'es', messages: { es } })
const statuses = [
  { value: 'draft', label: 'Borrador', color: 'gray' },
  { value: 'live', label: 'Publicado', color: 'green' },
]
const field = (componentProps: Record<string, unknown>): FieldConfig =>
  ({ id: 'status', key: 'status', label: 'Estado', type: FieldType.STATUS, componentProps: { statuses, ...componentProps } }) as FieldConfig

const clearButton = (w: ReturnType<typeof mount>) => w.find(`button[aria-label="${es.nadota.clearSelection}"]`)

/** Status-4: `->clearable()` no tenía cómo vaciarse en el form. */
describe('FieldStatus clearable', () => {
  it('con clearable y un valor, ofrece vaciarlo y emite null', async () => {
    const w = mount(FieldStatus, { props: { field: field({ clearable: true }), modelValue: 'live' }, global: { plugins: [i18n()] } })

    await clearButton(w).trigger('click')

    expect(w.emitted('update:modelValue')?.at(-1)).toEqual([null])
  })

  it('sin clearable, vacío o deshabilitado no lo ofrece', () => {
    const cases = [
      { field: field({}), modelValue: 'live' },
      { field: field({ clearable: true }), modelValue: null },
      { field: field({ clearable: true }), modelValue: 'live', disabled: true },
    ]
    for (const props of cases) {
      const w = mount(FieldStatus, { props, global: { plugins: [i18n()] } })
      expect(clearButton(w).exists()).toBe(false)
    }
  })
})
