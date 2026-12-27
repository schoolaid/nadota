import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, effectScope } from 'vue'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'

const toastError = vi.hoisted(() => vi.fn())
vi.mock('vue-sonner', () => ({ toast: { error: toastError, success: vi.fn(), info: vi.fn(), warning: vi.fn(), dismiss: vi.fn() } }))

import { useDelete } from '../../composables/crud/useDelete'
import { useStore } from '../../composables/crud/useStore'
import { useUpdate } from '../../composables/crud/useUpdate'
import { resetNadota, type ErrorContext, type ErrorHandlerResult } from '..'
import { configureNadotaForTest } from '../testing'

const conflict = () => Object.assign(new Error('x'), { response: { status: 409, data: { message: 'Conflicto' } } })

/** Crea el composable dentro de una app con vue-query, como lo usa la app. */
function within<T>(factory: () => T): T {
  const app = createApp({})
  app.use(VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { mutations: { retry: false } } }) })
  return app.runWithContext(() => effectScope().run(factory)!)
}

const repository = {
  queryKey: () => ['x'] as const,
  store: () => Promise.reject(conflict()),
  update: () => Promise.reject(conflict()),
  delete: () => Promise.reject(conflict()),
}

let seen: ErrorContext[] = []
let answer: ErrorHandlerResult = undefined

beforeEach(() => {
  seen = []
  answer = undefined
  toastError.mockReset()
  configureNadotaForTest({
    errors: {
      handlers: [(_error, ctx) => {
        seen.push(ctx)
        return answer
      }],
    },
  })
})
afterEach(() => resetNadota())

describe('los composables de crud le dicen a los handlers qué estaban haciendo', () => {
  it('crear, editar y borrar', async () => {
    await within(() => useStore(repository as never, { errorHandler: true })).mutateAsync({}).catch(() => {})
    await within(() => useUpdate(repository as never, { errorHandler: true })).mutateAsync({ id: 1, data: {} }).catch(() => {})
    await within(() => useDelete(repository as never, { errorHandler: true })).mutateAsync(1).catch(() => {})
    expect(seen.map((ctx) => ctx.origin)).toEqual(['create', 'update', 'delete'])
    expect(seen[0]).toMatchObject({ statusCode: 409, body: { message: 'Conflicto' } })
  })

  it('el origen que pasa el llamador manda', async () => {
    await within(() => useStore(repository as never, { errorHandler: { origin: 'other' } })).mutateAsync({}).catch(() => {})
    expect(seen.map((ctx) => ctx.origin)).toEqual(['other'])
  })

  it('sin errorHandler no se avisa ni se pregunta a los handlers (como hoy)', async () => {
    await within(() => useStore(repository as never)).mutateAsync({}).catch(() => {})
    expect(seen).toEqual([])
    expect(toastError).not.toHaveBeenCalled()
  })

  it('un handler que ya avisó deja callado el aviso de nadota', async () => {
    answer = { handled: true }
    await within(() => useStore(repository as never, { errorHandler: true })).mutateAsync({}).catch(() => {})
    expect(seen).toHaveLength(1)
    expect(toastError).not.toHaveBeenCalled()
  })
})
