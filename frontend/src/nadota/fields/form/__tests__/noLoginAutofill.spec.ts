// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import type { Component } from 'vue'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import es from '@/modules/nadota/locales/es/nadota-utils.json'
import type { FieldConfig } from '../../../types/FieldConfig'
import FieldPassword from '../FieldPassword.vue'
import FieldText from '../FieldText.vue'
import FieldEmail from '../FieldEmail.vue'

enableAutoUnmount(afterEach)

const i18n = () => createI18n({ legacy: false, locale: 'es', missingWarn: false, fallbackWarn: false, messages: { es } })

/**
 * El navegador rellenó el login guardado del admin en el form de un usuario: su contraseña en el
 * input de contraseña y su correo en un input de texto, y guardar los escribió en el usuario editado
 * (SchoolAid, 2026-10-13). Un input de un form nunca es un login.
 */
describe.each<[string, Component, string]>([
  ['FieldPassword', FieldPassword, 'new-password'],
  ['FieldText', FieldText, 'off'],
  ['FieldEmail', FieldEmail, 'off'],
])('%s', (_name, component, expected) => {
  it(`le pide al navegador no rellenar un login guardado (autocomplete=${expected})`, () => {
    const field = { key: 'x', label: 'X' } as FieldConfig
    const wrapper = mount(component, { props: { field, modelValue: '' }, global: { plugins: [i18n()] } })

    expect(wrapper.get('input').attributes('autocomplete')).toBe(expected)
  })
})
