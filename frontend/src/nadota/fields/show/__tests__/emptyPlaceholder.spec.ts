import { describe, expect, it, vi } from 'vitest'
import { createSSRApp, h, type Component } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createI18n } from 'vue-i18n'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { NadotaI18n } from '@/modules/nadota/runtime'
import { configureNadotaForTest } from '@/modules/nadota/runtime/testing'

// Los clientes HTTP leen `window.location` al importarse; aquí ningún campo llama al API.
vi.mock('@/services/Api', () => ({ default: {} }))
vi.mock('@/services/ApiResolver', () => ({
  getAuthClient: () => ({}),
  getAuthContext: () => 'tenant',
  authContext: 'tenant',
  isCentral: false,
  isTenant: true,
}))

import FieldArray from '../FieldArray.vue'
import FieldBelongsTo from '../FieldBelongsTo.vue'
import FieldBoolean from '../FieldBoolean.vue'
import FieldCheckbox from '../FieldCheckbox.vue'
import FieldCheckboxList from '../FieldCheckboxList.vue'
import FieldCode from '../FieldCode.vue'
import FieldColor from '../FieldColor.vue'
import FieldCurrency from '../FieldCurrency.vue'
import FieldDate from '../FieldDate.vue'
import FieldDatetime from '../FieldDatetime.vue'
import FieldEmail from '../FieldEmail.vue'
import FieldExists from '../FieldExists.vue'
import FieldFile from '../FieldFile.vue'
import FieldHasOne from '../FieldHasOne.vue'
import FieldHtml from '../FieldHtml.vue'
import FieldImage from '../FieldImage.vue'
import FieldJson from '../FieldJson.vue'
import FieldKeyValue from '../FieldKeyValue.vue'
import FieldMorphTo from '../FieldMorphTo.vue'
import FieldMultiImage from '../FieldMultiImage.vue'
import FieldNumber from '../FieldNumber.vue'
import FieldPassword from '../FieldPassword.vue'
import FieldPercentage from '../FieldPercentage.vue'
import FieldRadio from '../FieldRadio.vue'
import FieldRichText from '../FieldRichText.vue'
import FieldSelect from '../FieldSelect.vue'
import FieldSelectMultiple from '../FieldSelectMultiple.vue'
import FieldSignature from '../FieldSignature.vue'
import FieldStatus from '../FieldStatus.vue'
import FieldText from '../FieldText.vue'
import FieldTextarea from '../FieldTextarea.vue'
import FieldTime from '../FieldTime.vue'
import FieldUrl from '../FieldUrl.vue'

/**
 * En la ficha, un campo sin dato muestra el placeholder «—» en vez de quedar en blanco (un hueco
 * bajo la etiqueta se lee como "no cargó"). Render por SSR: el entorno de vitest es `node`.
 */

const PLACEHOLDER = '—'
const Empty = { render: () => null }

async function render(component: Component, field: Record<string, unknown>, item: unknown = {}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:pathMatch(.*)*', component: Empty }],
  })
  const app = createSSRApp({
    render: () => h(component, { field: { key: 'x', label: 'X', ...field }, item }),
  })
  app.use(createPinia())
  app.use(router)
  const i18n = createI18n({
    legacy: false,
    locale: 'es',
    missingWarn: false,
    fallbackWarn: false,
    messages: { es: {} },
  })
  // nadota suma sus textos al i18n (los del motor, nadota.common.* incluidos) y los fields de fecha
  // leen la zona del contrato: se configura con el mismo i18n que usa la app de prueba.
  configureNadotaForTest({ i18n: i18n as unknown as NadotaI18n })
  app.use(i18n)
  await router.push('/')
  await router.isReady()
  return renderToString(app)
}

/** Texto visible: sin etiquetas ni comentarios de SSR. */
const text = (html: string) =>
  html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, '')
    .trim()

const scalarFields: Array<[string, Component, Record<string, unknown>?]> = [
  ['text', FieldText],
  ['textarea', FieldTextarea],
  ['email', FieldEmail],
  ['url', FieldUrl],
  ['number', FieldNumber],
  ['currency', FieldCurrency],
  ['percentage', FieldPercentage],
  ['date', FieldDate],
  ['datetime', FieldDatetime],
  ['time', FieldTime],
  ['boolean', FieldBoolean],
  ['checkbox', FieldCheckbox],
  ['exists', FieldExists],
  ['select', FieldSelect, { options: [{ value: 'a', label: 'A' }] }],
  ['status', FieldStatus, { options: [{ value: 'a', label: 'A' }] }],
  ['radio', FieldRadio, { options: [{ value: 'a', label: 'A' }] }],
  ['color', FieldColor],
  ['code', FieldCode],
  ['json', FieldJson],
  ['html', FieldHtml],
  ['richText', FieldRichText],
  ['password', FieldPassword],
  ['belongsTo', FieldBelongsTo],
  ['morphTo', FieldMorphTo],
  ['hasOne', FieldHasOne],
  ['image', FieldImage],
  ['file', FieldFile],
  ['signature', FieldSignature],
]

const listFields: Array<[string, Component, Record<string, unknown>?]> = [
  ['array', FieldArray],
  ['selectMultiple', FieldSelectMultiple, { options: [{ value: 'a', label: 'A' }] }],
  ['checkboxList', FieldCheckboxList, { options: [{ value: 'a', label: 'A' }] }],
  ['keyValue', FieldKeyValue],
  ['multiImage', FieldMultiImage],
]

describe('ficha de nadota: placeholder de valor vacío', () => {
  describe.each(scalarFields)('%s', (_, component, extra = {}) => {
    it.each([
      ['null', { value: null }],
      ['sin la clave en el item', {}],
      ["''", { value: '' }],
    ])('con %s muestra «—»', async (_label, valueProps) => {
      const html = await render(component, { ...extra, ...valueProps })
      expect(text(html)).toBe(PLACEHOLDER)
    })
  })

  describe.each(listFields)('%s', (_, component, extra = {}) => {
    it.each([
      ['null', { value: null }],
      ['[]', { value: [] }],
    ])('con %s muestra «—»', async (_label, valueProps) => {
      const html = await render(component, { ...extra, ...valueProps })
      expect(text(html)).toBe(PLACEHOLDER)
    })
  })

  it.each([
    ['text', FieldText],
    ['textarea', FieldTextarea],
  ])('%s con solo espacios muestra «—», no un hueco', async (_, component) => {
    const html = await render(component, { value: '   ' })
    expect(text(html)).toBe(PLACEHOLDER)
  })

  it.each([
    ['number 0', FieldNumber, 0, '0'],
    ['text "0"', FieldText, '0', '0'],
    ['checkbox false', FieldCheckbox, false, 'No'],
    ['percentage 0', FieldPercentage, 0, '0%'],
  ])('%s es un valor, no vacío', async (_, component, value, expected) => {
    const html = await render(component, { value })
    expect(text(html)).toContain(expected)
    expect(text(html)).not.toBe(PLACEHOLDER)
  })

  it('percentage muestra el número guardado con su signo (12.5 → 12.5%)', async () => {
    const html = await render(FieldPercentage, { value: '12.50' })
    expect(text(html).replace(/\s+/g, '')).toBe('12.5%')
  })

  it('multiImage pinta una miniatura por imagen guardada', async () => {
    const html = await render(FieldMultiImage, {
      value: [
        { path: 'uploads/a.jpg', name: 'a.jpg', url: 'https://cdn.test/a.jpg' },
        { path: 'uploads/b.jpg', name: 'b.jpg', url: 'https://cdn.test/b.jpg' },
      ],
    })
    expect(html.match(/<img /g)).toHaveLength(2)
    expect(html).toContain('src="https://cdn.test/b.jpg"')
  })
})
