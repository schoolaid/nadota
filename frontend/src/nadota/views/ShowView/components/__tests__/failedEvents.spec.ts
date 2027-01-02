// @vitest-environment jsdom
/**
 * Las filas `failed` del historial, en la pantalla real y con lo que manda cada versión del servidor. Una que no se
 * pudo guardar no es un fallo del usuario y no se muestra; una acción que falló sí, sin el SQL que la hizo fallar.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import { createPinia } from 'pinia'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { configureNadotaForTest } from '@/modules/nadota/runtime/testing'
import { resetNadota } from '@/modules/nadota/runtime'
import type { NadotaHttpClient } from '@/modules/nadota/runtime/types'
import ShowActionEvents from '../ShowActionEvents.vue'

enableAutoUnmount(afterEach)
afterEach(() => resetNadota())

const VALUE = 'ana@familia.test'
const sql = (statement: string) =>
  `SQLSTATE[22001]: String data, right truncated: 1406 Data too long (Connection: tenant, SQL: ${statement} "${VALUE}")`

async function history(name: string, exception: string | null): Promise<string> {
  const event = {
    id: 1, batchId: 'b', name, status: 'failed', user: { id: 1, name: 'Ada', email: 'ada@escuela.test' },
    original: null, changes: null, fields: [], exception, createdAt: '2026-07-01 10:00:00',
  }
  const body = { data: [event], meta: { current_page: 1, last_page: 1, per_page: 10, total: 1 } }
  const get = vi.fn().mockResolvedValue({ status: 200, data: body })
  const i18n = createI18n({ legacy: false, locale: 'es', messages: { es: {} }, missingWarn: false, fallbackWarn: false })
  configureNadotaForTest({ i18n, http: () => ({ get }) as unknown as NadotaHttpClient })
  const wrapper = mount(ShowActionEvents, {
    props: { url: '/nadota-api/student/resource/7/action-events' },
    global: { plugins: [createPinia(), i18n, [VueQueryPlugin, { queryClient: new QueryClient() }]] },
  })
  await flushPromises()
  await vi.waitFor(() => expect(wrapper.text()).toMatch(/Ada|Sin historial/))
  return wrapper.text()
}

describe('las filas fallidas del historial', () => {
  it.each([
    ['el SQL de un servidor anterior', 'update', sql('insert into `action_events`')],
    ['el SQL de un servidor anterior, de una acción', 'action:close', sql('insert into `action_events`')],
    ['el texto corto de 2.1.9', 'update', 'Illuminate\\Database\\QueryException: SQLSTATE[22001] 1406'],
    ['el de ahora', 'action:close', 'Illuminate\\Database\\QueryException: SQLSTATE[22001] 1406 (action_events)'],
    ['ninguno: se vació', 'update', null],
  ])('una que no se pudo guardar no se muestra, con %s', async (_case, name, exception) => {
    const text = await history(name, exception)
    expect(text).toContain('Sin historial')
    expect(text).not.toContain(VALUE)
  })

  it.each([
    ['el SQL de un servidor anterior', sql('update `people` set `email` ='), 'Error en la acción'],
    ['el texto corto', 'SQLSTATE[22001] 1406', 'Error en la acción'],
    ['sin texto', null, 'Error en la acción'],
    ['el motivo de la app', 'La caja ya está cerrada.', 'La caja ya está cerrada.'],
  ])('una acción que falló se muestra, con %s', async (_case, exception, reason) => {
    const text = await history('action:close', exception)
    expect(text).toContain('Ada')
    expect(text).toContain(reason)
    expect(text).not.toMatch(/SQL|ana@familia/)
  })
})
