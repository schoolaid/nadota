// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref, type Ref } from 'vue'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'

// El paquete pide las opciones con el `http` del contrato (`nadotaHttp()`), no con el Api de la app.
const { getMock } = vi.hoisted(() => ({ getMock: vi.fn() }))
vi.mock('@/modules/nadota/runtime', () => ({
  nadotaHttp: () => ({ get: getMock }),
}))

import { useSelectAsyncQuery } from '../useSelectAsyncQuery'

/** Monta el composable dentro de una app mínima con VueQuery (useQueryClient necesita el provide). */
function withQuery<T>(setup: () => T): T {
  let result!: T
  const Comp = defineComponent({
    setup() {
      result = setup()
      return () => h('div')
    },
  })
  const app = createApp(Comp)
  app.use(VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) })
  app.mount(document.createElement('div'))
  return result
}

async function flush() {
  for (let i = 0; i < 5; i++) {
    await nextTick()
    await new Promise((r) => setTimeout(r, 0))
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  getMock.mockResolvedValue({ data: { success: true, options: [{ value: 1, label: 'Ana' }] } } as never)
})

describe('useSelectAsyncQuery — params extra (scope de nadota)', () => {
  it('manda los params extra en la petición de opciones, junto a search', async () => {
    const extraParams: Ref<Record<string, unknown> | undefined> = ref({ scope: { grade: 5 } })

    withQuery(() =>
      useSelectAsyncQuery({
        optionsUrl: ref('/nadota-api/enrollments/resource/field/student/options'),
        searchQuery: ref('ana'),
        enabled: ref(true),
        extraParams,
      }),
    )
    await flush()

    expect(getMock).toHaveBeenCalledTimes(1)
    expect(getMock).toHaveBeenCalledWith('/nadota-api/enrollments/resource/field/student/options', {
      scope: { grade: 5 },
      search: 'ana',
    })
  })

  it('vuelve a pedir cuando cambian los params extra', async () => {
    const extraParams: Ref<Record<string, unknown> | undefined> = ref({ scope: { grade: 5 } })

    withQuery(() =>
      useSelectAsyncQuery({ optionsUrl: ref('/opts'), searchQuery: ref(''), enabled: ref(true), extraParams }),
    )
    await flush()
    expect(getMock).toHaveBeenCalledTimes(1)

    extraParams.value = { scope: { grade: 7 } }
    await flush()

    expect(getMock).toHaveBeenCalledTimes(2)
    expect(getMock).toHaveBeenLastCalledWith('/opts', { scope: { grade: 7 } })
  })

  it('sin params extra la petición queda igual que antes', async () => {
    withQuery(() => useSelectAsyncQuery({ optionsUrl: ref('/opts'), searchQuery: ref(''), enabled: ref(true) }))
    await flush()

    expect(getMock).toHaveBeenCalledWith('/opts', {})
  })
})
