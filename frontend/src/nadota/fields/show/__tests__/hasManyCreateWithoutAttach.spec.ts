// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createI18n } from 'vue-i18n'
import FieldHasMany from '../FieldHasMany.vue'
import { configureNadotaForTest } from '../../../runtime/testing'
import { resetNadota } from '../../../runtime'
import { FieldType } from '../../../types/FieldType'
import type { FieldConfig } from '../../../types/FieldConfig'

/*
| Crear un registro relacionado y vincular uno existente son permisos distintos. El backend resuelve
| canCreate con la política `create` del recurso relacionado (nadota HasMany::resolveCanCreate);
| `fieldPermissions.attach` solo decide «Agregar». Antes la sección escondía «Crear» también cuando
| attach era false. Viene de SchoolAid (948a173b).
*/

enableAutoUnmount(afterEach)
afterEach(() => resetNadota())

function imagesField(canCreate: boolean, rows: number): FieldConfig {
  return {
    key: 'images',
    label: 'Imágenes',
    type: FieldType.HAS_MANY,
    relation: {
      resource: 'ad-image',
      canCreate,
      ...(canCreate
        ? { createContext: { parentResource: 'ad', parentId: 7, relatedResource: 'ad-image', foreignKey: 'ad_id', prefill: { ad_id: 7 }, lock: ['ad_id'], returnUrl: '/resources/ad/7' } }
        : {}),
    },
    componentProps: { resource: 'ad-image', canCreate, canAttach: false, canDetach: false, attachment: { canAttach: false, canDetach: false } },
    value: {
      data: Array.from({ length: rows }, (_, i) => ({ id: i + 1, label: `Imagen ${i + 1}`, resource: 'ad-image' })),
      meta: { total: rows },
    },
  } as unknown as FieldConfig
}

async function mountField(field: FieldConfig, fieldPermissions?: { attach?: boolean; detach?: boolean }) {
  const i18n = createI18n({ legacy: false, locale: 'es', messages: { es: {} }, missingWarn: false, fallbackWarn: false })
  configureNadotaForTest({ i18n })
  const page = { template: '<div />' }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: page },
      { path: '/resources/:resourceName/create', name: 'resources.create', component: page },
      { path: '/resources/:resourceName/:resourceId', name: 'resources.show', component: page },
    ],
  })
  await router.push('/')
  const wrapper = mount(FieldHasMany, {
    props: { field, item: {}, fieldPermissions },
    global: { plugins: [router, i18n, [VueQueryPlugin, { queryClient: new QueryClient() }]] },
  })
  await flushPromises()
  return wrapper
}

const createLinks = (wrapper: Awaited<ReturnType<typeof mountField>>) =>
  wrapper.findAll('a').filter((link) => link.attributes('href')?.split('?')[0] === '/resources/ad-image/create')

describe('FieldHasMany: «Crear» no depende del permiso de attach', () => {
  it('con attach negado y la sección vacía, muestra «Crear» con la llave foránea fija', async () => {
    const wrapper = await mountField(imagesField(true, 0), { attach: false, detach: false })

    expect(createLinks(wrapper)).toHaveLength(1)
    const query = new URLSearchParams(createLinks(wrapper)[0].attributes('href')!.split('?')[1])
    expect(JSON.parse(query.get('prefill')!)).toEqual({ ad_id: 7 })
    expect(JSON.parse(query.get('lock')!)).toEqual(['ad_id'])
  })

  it('con attach negado y filas, también muestra «Crear»', async () => {
    const wrapper = await mountField(imagesField(true, 1), { attach: false, detach: false })
    expect(createLinks(wrapper).length).toBeGreaterThan(0)
  })

  it('si el servidor dice que no puede crear, no hay «Crear» diga lo que diga attach', async () => {
    for (const permissions of [{ attach: false, detach: false }, { attach: true, detach: true }, undefined]) {
      expect(createLinks(await mountField(imagesField(false, 0), permissions))).toHaveLength(0)
      expect(createLinks(await mountField(imagesField(false, 1), permissions))).toHaveLength(0)
    }
  })

  it('con attach permitido sigue mostrando «Crear»', async () => {
    const wrapper = await mountField(imagesField(true, 0), { attach: true, detach: true })
    expect(createLinks(wrapper)).toHaveLength(1)
  })
})
