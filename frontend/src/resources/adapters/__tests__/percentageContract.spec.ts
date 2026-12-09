// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import { configureNadotaForTest } from '@/modules/nadota/runtime/testing'
import { resetNadota } from '@/modules/nadota/runtime'
import { FieldType } from '@/modules/nadota/types/FieldType'
import type { FieldConfig } from '@/modules/nadota/types/FieldConfig'
import FormFieldPercentage from '@/modules/nadota/fields/form/FieldPercentage.vue'
import ShowFieldPercentage from '@/modules/nadota/fields/show/FieldPercentage.vue'
import IndexFieldPercentage from '@/modules/nadota/fields/index/FieldPercentage.vue'
import type { ResourceField } from '@/modules/resources/interfaces/ResourceField'
import { resourceFieldToFormField } from '../resourceToCreateConfig'
import { resourceFieldToShowField } from '../resourceToShowConfig'

/*
| Hallazgo 2 de QA (nadota-unificar): el front consume el field `Percentage` del contrato de la tarea
| hermana (/home/evtray/code/marketaid/contrato-nadota-unificar.md, «Ejemplo literal» de
| GET /nadota-api/discounts/resource/7) y ninguna prueba lo usaba: ignorar `props.min` o renombrar
| `props.max`/`props.decimals` dejaba todo en verde. Este spec pasa ese field literal por los
| adaptadores y monta los tres FieldPercentage.
*/

// Literal del contrato: no editar sin cambiar el contrato.
const CONTRACT_FIELD = {
  key: 'discount_percent',
  label: 'Descuento',
  attribute: 'discount_percent',
  type: 'percentage',
  component: 'FieldPercentage',
  readonly: false,
  disabled: false,
  required: true,
  props: { min: 0, max: 100, step: 0.01, decimals: 2 },
  rules: ['required', 'numeric', 'min:0', 'max:100'],
  value: 12.5,
}

// La forma real que vio la QA de la tarea hermana: no obligatorio (`nullable`) y, en la respuesta de
// PUT/POST, el decimal de BD como texto.
const SAVED_FIELD = { ...CONTRACT_FIELD, required: false, rules: ['nullable', 'numeric', 'min:0', 'max:100'], value: '12.50' }

const asResourceField = (field: object) => field as unknown as ResourceField
const variant = (props: Partial<typeof CONTRACT_FIELD.props>, value: unknown = CONTRACT_FIELD.value) =>
  asResourceField({ ...CONTRACT_FIELD, props: { ...CONTRACT_FIELD.props, ...props }, value })

enableAutoUnmount(afterEach)
const i18n = createI18n({ legacy: false, locale: 'es', messages: { es: {} }, missingWarn: false, fallbackWarn: false })
const global = { plugins: [i18n] }
beforeEach(() => configureNadotaForTest({ i18n }))
afterEach(() => resetNadota())

function mountForm(source: ResourceField, modelValue?: unknown) {
  const field = resourceFieldToFormField(source) as unknown as FieldConfig
  return mount(FormFieldPercentage, { props: { field, ...(modelValue !== undefined ? { modelValue } : {}) }, global })
}

function showText(source: ResourceField) {
  const field = resourceFieldToShowField(source) as unknown as FieldConfig
  return mount(ShowFieldPercentage, { props: { field, item: {} }, global }).text().replace(/\s+/g, '')
}

function indexText(source: ResourceField) {
  const field = resourceFieldToShowField(source) as unknown as FieldConfig
  return mount(IndexFieldPercentage, { props: { field, item: {} }, global }).text().replace(/\s+/g, '')
}

describe('Percentage: el field literal del contrato', () => {
  it('trae exactamente las props que el front lee', () => {
    expect(Object.keys(CONTRACT_FIELD.props).sort()).toEqual(['decimals', 'max', 'min', 'step'])
  })

  it('los adaptadores lo leen como PERCENTAGE con sus props', () => {
    const form = resourceFieldToFormField(asResourceField(CONTRACT_FIELD))
    const show = resourceFieldToShowField(asResourceField(CONTRACT_FIELD))

    expect(form.type).toBe(FieldType.PERCENTAGE)
    expect(show.type).toBe(FieldType.PERCENTAGE)
    expect(form.componentProps).toMatchObject(CONTRACT_FIELD.props)
    expect(show.componentProps).toMatchObject(CONTRACT_FIELD.props)
  })

  it('form: el input lleva min/max/step del contrato y muestra el valor', () => {
    const input = mountForm(asResourceField(CONTRACT_FIELD)).find('input')

    expect(input.attributes('min')).toBe('0')
    expect(input.attributes('max')).toBe('100')
    expect(input.attributes('step')).toBe('0.01')
    expect((input.element as HTMLInputElement).value).toBe('12.5')
  })

  it('form: escribir 12.5 emite el número 12.5; vaciarlo, null', async () => {
    // Desde vacío: el input de tipo number ya muestra 12.5 y Vue no ve cambio si se escribe lo mismo
    const field = resourceFieldToFormField(variant({}, null)) as unknown as FieldConfig
    // Como un v-model del padre: lo emitido vuelve como modelValue
    const wrapper = mount(FormFieldPercentage, {
      props: { field, modelValue: null, 'onUpdate:modelValue': (v: unknown) => wrapper.setProps({ modelValue: v as number | null }) },
      global,
    })
    const input = wrapper.find('input')

    await input.setValue('12.5')
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([12.5])
    await input.setValue('')
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([null])
  })

  it('form: min/max/step salen de props, no de los defaults (null = sin tope)', () => {
    const input = mountForm(variant({ min: 5, max: null, step: 0.5 })).find('input')

    expect(input.attributes('min')).toBe('5')
    expect(input.attributes('max')).toBeUndefined()
    expect(input.attributes('step')).toBe('0.5')
  })

  it('form: con el "12.50" de la respuesta de guardar muestra 12.5', () => {
    expect((mountForm(asResourceField(SAVED_FIELD)).find('input').element as HTMLInputElement).value).toBe('12.5')
  })

  it('show e index: 12.5 con su %', () => {
    expect(showText(asResourceField(CONTRACT_FIELD))).toBe('12.5%')
    expect(indexText(asResourceField(CONTRACT_FIELD))).toBe('12.5%')
  })

  it('show e index: el "12.50" de la respuesta de guardar también es 12.5%', () => {
    expect(showText(asResourceField(SAVED_FIELD))).toBe('12.5%')
    expect(indexText(asResourceField(SAVED_FIELD))).toBe('12.5%')
  })

  it('show e index: decimals sale de props', () => {
    expect(showText(variant({ decimals: 2 }, 12.345))).toBe('12.35%')
    expect(showText(variant({ decimals: 0 }, 12.345))).toBe('12%')
    expect(indexText(variant({ decimals: 1 }, 12.345))).toBe('12.3%')
  })

  it('show e index: sin valor no hay %', () => {
    expect(showText(variant({}, null))).not.toContain('%')
    expect(indexText(variant({}, null))).not.toContain('%')
  })
})
