/**
 * nadota configurado para tests: i18n real (vacío, en `es`) y un `http` que falla si alguien lo usa
 * sin pasar el suyo. Cada test pasa lo que necesite en `overrides`.
 */
import { createI18n } from 'vue-i18n'
import { configureNadota } from './runtime'
import type { NadotaConfig, NadotaHttpClient } from './types'

export function configureNadotaForTest(overrides: Partial<NadotaConfig> = {}): void {
  const i18n = createI18n({
    locale: 'es',
    fallbackLocale: 'en',
    messages: { es: {}, en: {} },
    missingWarn: false,
    fallbackWarn: false,
  })
  const unavailable = () => Promise.reject(new Error('nadota test: http sin configurar'))
  const http: NadotaHttpClient = {
    get: unavailable,
    post: unavailable,
    put: unavailable,
    patch: unavailable,
    delete: unavailable,
    getBlob: unavailable,
  }
  configureNadota({ http: () => http, i18n, ...overrides })
}
