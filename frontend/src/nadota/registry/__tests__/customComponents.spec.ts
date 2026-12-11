import { afterEach, describe, expect, it, vi } from 'vitest'
import { findByName, findByPath, resolveCustomComponent, scopeIncludes } from '../customComponents'
import { resetNadota } from '../../runtime'
import { configureNadotaForTest } from '../../runtime/testing'

const loader = () => async () => ({})

// Claves como las del mapa de la app (src/plugins/nadota.components.ts): rutas `/src/...`.
const map = {
  '/src/modules/orders/views/OrderShow.vue': loader(),
  '/src/modules/orders/views/OrderCreateView.vue': loader(),
  '/src/modules/orders/components/OrdersHistoryContent.vue': loader(),
  '/src/modules/purchase-orders/components/purchase-order-form/PurchaseOrderForm.vue': loader(),
  '/src/modules/action-events/views/ActionEventShow.vue': loader(),
  '/src/modules/custom-fields/components/FieldCustomRegistrationRequestData.vue': loader(),
  '/src/modules/schedules/views/ScheduleEdit.vue': loader(),
}

afterEach(() => resetNadota())

describe('findByName (vistas custom de un recurso)', () => {
  it('ficha: si el módulo no coincide, busca solo por nombre (ActionEventShow se mudó de nadota)', () => {
    expect(findByName(map, '/src/modules/nadota/views/ActionEventShow', 'resourceShow'))
      .toBe(map['/src/modules/action-events/views/ActionEventShow.vue'])
  })

  it('listado: con módulo equivocado no hay respaldo por nombre (así era)', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(findByName(map, '/src/modules/ordrs/components/OrdersHistoryContent', 'resourceIndex')).toBeNull()
    expect(findByName(map, '/src/modules/orders/components/OrdersHistoryContent', 'resourceIndex'))
      .toBe(map['/src/modules/orders/components/OrdersHistoryContent.vue'])
  })

  it('crear: los componentes se buscan también en subcarpetas', () => {
    expect(findByName(map, '/src/modules/purchase-orders/components/purchase-order-form/PurchaseOrderForm', 'resourceCreate'))
      .toBe(map['/src/modules/purchase-orders/components/purchase-order-form/PurchaseOrderForm.vue'])
  })

  it('editar: solo vistas *Edit*, *Update* o *Create*', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(findByName(map, '/src/modules/orders/views/OrderShow', 'resourceEdit')).toBeNull()
    expect(findByName(map, '/src/modules/orders/views/OrderCreateView', 'resourceEdit'))
      .toBe(map['/src/modules/orders/views/OrderCreateView.vue'])
    expect(findByName(map, '/src/modules/schedules/views/ScheduleEdit.vue', 'resourceEdit'))
      .toBe(map['/src/modules/schedules/views/ScheduleEdit.vue'])
  })
})

describe('findByPath (fields y forms de acción)', () => {
  it('un field acepta @/ y path sin .vue', () => {
    expect(findByPath(map, '@/modules/custom-fields/components/FieldCustomRegistrationRequestData.vue', 'field'))
      .toBe(map['/src/modules/custom-fields/components/FieldCustomRegistrationRequestData.vue'])
    expect(findByPath(map, '/src/modules/custom-fields/components/FieldCustomRegistrationRequestData', 'field'))
      .toBe(map['/src/modules/custom-fields/components/FieldCustomRegistrationRequestData.vue'])
  })

  it('un form de acción no convierte @/ y solo mira components/', () => {
    expect(findByPath(map, '@/modules/custom-fields/components/FieldCustomRegistrationRequestData.vue', 'actionForm')).toBeNull()
    expect(findByPath(map, '/src/modules/orders/views/OrderShow', 'actionForm')).toBeNull()
    expect(findByPath(map, '/src/modules/orders/components/OrdersHistoryContent', 'actionForm'))
      .toBe(map['/src/modules/orders/components/OrdersHistoryContent.vue'])
  })
})

describe('scopeIncludes', () => {
  it('reproduce los globs de cada consumidor', () => {
    expect(scopeIncludes('field', '/src/components/Foo.vue')).toBe(true)
    expect(scopeIncludes('field', '/src/modules/x/fields/a/Foo.vue')).toBe(true)
    expect(scopeIncludes('resourceIndex', '/src/modules/x/views/a/Foo.vue')).toBe(false)
    expect(scopeIncludes('resourceShow', '/src/modules/x/views/XShow.vue')).toBe(true)
    expect(scopeIncludes('resourceShow', '/src/modules/x/views/XList.vue')).toBe(false)
  })
})

describe('resolveCustomComponent', () => {
  it('pide el mapa de la app una sola vez', async () => {
    const components = vi.fn(async () => map)
    configureNadotaForTest({ components })

    await resolveCustomComponent('/src/modules/orders/views/OrderShow', 'resourceShow')
    const found = await resolveCustomComponent('@/modules/custom-fields/components/FieldCustomRegistrationRequestData', 'field')

    expect(components).toHaveBeenCalledTimes(1)
    expect(found).toBe(map['/src/modules/custom-fields/components/FieldCustomRegistrationRequestData.vue'])
  })
})
