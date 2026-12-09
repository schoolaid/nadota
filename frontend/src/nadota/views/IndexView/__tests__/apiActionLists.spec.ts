import { describe, expect, it } from 'vitest'
import type { ApiAction } from '@/modules/nadota/types/ActionTypes'
import { bulkApiActions, rowApiActions } from '../apiActionLists'

const action = (key: string, extra: Partial<ApiAction> = {}): ApiAction =>
  ({ key, name: key, showOnIndex: true, standalone: false, ...extra }) as ApiAction

describe('acciones del API en el listado', () => {
  const actions = [
    action('export'),
    action('delete-preview', { singleOnly: true }),
    action('import', { standalone: true }),
    action('detail-only', { showOnIndex: false }),
  ]

  it('una fila ofrece las del listado que no son standalone, también las singleOnly', () => {
    expect(rowApiActions(actions).map((a) => a.key)).toEqual(['export', 'delete-preview'])
  })

  it('una selección no ofrece las singleOnly', () => {
    expect(bulkApiActions(actions).map((a) => a.key)).toEqual(['export'])
  })
})
