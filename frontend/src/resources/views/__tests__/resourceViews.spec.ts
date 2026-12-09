// @vitest-environment jsdom
/**
 * Vistas propias que pone la app por recurso (`createNadota({ resourceViews })`): sin override del
 * backend, la edición y la ficha montan la de la app; con override del backend, gana el backend.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { configureNadotaForTest } from '@/modules/nadota/runtime/testing'
import { resetNadota } from '@/modules/nadota/runtime'

enableAutoUnmount(afterEach)

const state = vi.hoisted(() => ({ components: {} as Record<string, string>, routeName: 'resources.show' }))

vi.mock('@/modules/resources/stores/resource', async () => {
  const { ref: vueRef } = await import('vue')
  const info = vueRef({ components: state.components })
  return { useResourceStore: () => ({ info, __set: (c: Record<string, string>) => (info.value = { components: c }) }) }
})
vi.mock('pinia', () => ({ storeToRefs: (store: { info: unknown }) => ({ info: store.info }) }))
vi.mock('vue-router', () => ({
  useRoute: () => ({ name: state.routeName }),
  RouterView: defineComponent({ setup: () => () => h('div', 'router-view') }),
}))
vi.mock('../ResourceEdit.vue', () => ({ default: defineComponent({ setup: () => () => h('div', 'generic-edit') }) }))
vi.mock('../ResourceShow.vue', () => ({ default: defineComponent({ setup: () => () => h('div', 'generic-show') }) }))
vi.mock('../components/loaders/LoaderShow.vue', () => ({ default: defineComponent({ setup: () => () => h('div') }) }))
vi.mock('../components/CustomViewFailedNotice.vue', () => ({ default: defineComponent({ setup: () => () => h('div', 'failed') }) }))

const { default: ResourceEditWrapper } = await import('../ResourceEditWrapper.vue')
const { default: ResourceShowWrapper } = await import('../ResourceShowWrapper.vue')
const { useResourceStore } = await import('@/modules/resources/stores/resource')

const AppEdit = defineComponent({ props: ['resourceName', 'resourceId'], setup: (p) => () => h('div', `app-edit ${p.resourceId}`) })
const AppShow = defineComponent({ props: ['resourceName', 'resourceId'], setup: (p) => () => h('div', `app-show ${p.resourceId}`) })
const BackendEdit = defineComponent({ setup: () => () => h('div', 'backend-edit') })

function configure() {
  configureNadotaForTest({
    resourceViews: {
      newsletter: { update: async () => ({ default: AppEdit }), show: async () => ({ default: AppShow }) },
    },
    components: async () => ({ '/src/modules/x/views/BackendEdit.vue': async () => ({ default: BackendEdit }) }),
  })
}

const setComponents = (components: Record<string, string>) =>
  (useResourceStore() as unknown as { __set: (c: Record<string, string>) => void }).__set(components)

afterEach(() => resetNadota())

describe('resourceViews en ResourceEditWrapper', () => {
  it('sin override del backend monta la vista de la app para ese recurso', async () => {
    configure()
    setComponents({ update: 'ResourceUpdate' })
    const w = mount(ResourceEditWrapper, { props: { resourceName: 'newsletter', resourceId: 5 } })
    await flushPromises()
    expect(w.text()).toBe('app-edit 5')
  })

  it('otro recurso sigue con la edición genérica', async () => {
    configure()
    setComponents({ update: 'ResourceUpdate' })
    const w = mount(ResourceEditWrapper, { props: { resourceName: 'family', resourceId: 5 } })
    await flushPromises()
    expect(w.text()).toBe('generic-edit')
  })

  it('el override del backend gana a la vista de la app', async () => {
    configure()
    setComponents({ update: '/src/modules/x/views/BackendEdit.vue' })
    const w = mount(ResourceEditWrapper, { props: { resourceName: 'newsletter', resourceId: 5 } })
    await flushPromises()
    expect(w.text()).toBe('backend-edit')
  })
})

describe('resourceViews en ResourceShowWrapper', () => {
  it('la ficha monta la vista de la app; otro recurso, la genérica', async () => {
    configure()
    setComponents({ show: 'ResourceShow' })
    const mine = mount(ResourceShowWrapper, { props: { resourceName: 'newsletter', resourceId: '9' } })
    const other = mount(ResourceShowWrapper, { props: { resourceName: 'family', resourceId: '9' } })
    await flushPromises()
    expect(mine.text()).toBe('app-show 9')
    expect(other.text()).toBe('generic-show')
  })

  it('cambiar de recurso con la misma `info` vuelve a resolver', async () => {
    configure()
    setComponents({ show: 'ResourceShow' })
    const w = mount(ResourceShowWrapper, { props: { resourceName: 'family', resourceId: '9' } })
    await flushPromises()
    expect(w.text()).toBe('generic-show')
    await w.setProps({ resourceName: 'newsletter' })
    await flushPromises()
    expect(w.text()).toBe('app-show 9')
  })
})

