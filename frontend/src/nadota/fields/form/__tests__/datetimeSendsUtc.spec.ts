// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import FieldDatetime from '../FieldDatetime.vue'
import { configureNadotaForTest } from '../../../runtime/testing'
import { FieldType } from '../../../types/FieldType'
import type { FieldConfig } from '../../../types/FieldConfig'

enableAutoUnmount(afterEach)

const i18n = () => createI18n({ legacy: false, locale: 'es', messages: { es: {} }, missingWarn: false, fallbackWarn: false })
const field = { key: 'starts_at', label: 'Inicio', type: FieldType.DATETIME } as unknown as FieldConfig

describe('FieldDatetime envía ISO en UTC', () => {
  it('cambiar la hora emite el instante en UTC; la que se ve sigue en la zona del market', async () => {
    configureNadotaForTest({ timezone: () => 'America/Guatemala' })
    // El backend manda la hora de pared sin zona (la del market)
    const w = mount(FieldDatetime, {
      props: { field, modelValue: '2026-09-01 22:39:00' },
      global: { plugins: [i18n()] },
      attachTo: document.body,
    })

    expect(w.text()).toContain('01/09/2026 22:39')

    await w.find('button').trigger('click')
    await flushPromises()
    const input = document.body.querySelector<HTMLInputElement>('#time-input')
    expect(input).not.toBeNull()
    input!.value = '08:15'
    input!.dispatchEvent(new Event('input'))
    await flushPromises()

    // 08:15 del 1/9 en Guatemala (UTC-6) = 14:15 UTC
    expect(w.emitted('update:modelValue')?.at(-1)).toEqual(['2026-09-01T14:15:00.000Z'])

    await w.setProps({ modelValue: '2026-09-01T14:15:00.000Z' })
    expect(w.text()).toContain('01/09/2026 08:15')
  })
})
