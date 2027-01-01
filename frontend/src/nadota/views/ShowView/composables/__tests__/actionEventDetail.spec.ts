import { describe, expect, it } from 'vitest'
import type { ActionEvent } from '@/modules/nadota/types/ActionEvent'
import {
  actionFailureReason,
  getActionEventActor,
  getActionEventDetail,
  dedupeActionEvents,
  isHiddenActionEvent,
  normalizeActionName,
} from '../actionEventDetail'

function eventStub(overrides: Partial<ActionEvent>): ActionEvent {
  return {
    id: 1,
    batchId: 'a2d9f59c-24f8-4409-950e-dd6c1402ef23',
    name: 'Updated',
    status: 'finished',
    user: { id: 1, name: 'Administrador de MarketAid', email: 'admin@schoolaid.app' },
    modelType: 'App\\Models\\Subscription',
    modelId: 541,
    original: null,
    changes: null,
    createdAt: '2026-09-27 22:35:22',
    ...overrides,
  }
}

/**
 * Fila real de producción (suscripción 541): el listener de la app guarda el registro creado en
 * `fields.data` y deja `original` y `changes` como arreglos vacíos.
 */
const createdByListener = eventStub({
  id: 37956,
  name: 'Created',
  fields: {
    data: {
      subscribable_id: 963,
      subscribable_type: 'App\\Models\\Student',
      plan_id: 11,
      next_billing: '2026-09-25T06:00:00.000000Z',
      active: true,
      transaction_type_id: 2,
      started_at: '2026-09-28T04:35:22.000000Z',
      expiration_date: '2027-05-05T06:00:00.000000Z',
      id: 541,
      plan: { id: 11, name: '3RD GRADE', duratable: { id: 2, name: 'Ciclo Escolar 26-27' } },
    },
  },
  original: [],
  changes: [],
})

describe('getActionEventDetail', () => {
  it('muestra el registro creado desde fields.data cuando changes llega vacío', () => {
    const detail = getActionEventDetail(createdByListener)

    expect(detail.rows).toContainEqual({ key: 'plan_id', before: undefined, after: 11 })
    expect(detail.rows).toContainEqual({
      key: 'expiration_date',
      before: undefined,
      after: '2027-05-05T06:00:00.000000Z',
    })
    expect(detail.hasAfter).toBe(true)
  })

  it('no ofrece columna "Antes" cuando original es un arreglo vacío', () => {
    expect(getActionEventDetail(createdByListener).hasBefore).toBe(false)
  })

  it('deja fuera las relaciones cargadas y resume sin id ni timestamps', () => {
    const detail = getActionEventDetail(createdByListener)

    expect(detail.rows.map((row) => row.key)).not.toContain('plan')
    expect(detail.keys).toEqual([
      'subscribable_id',
      'subscribable_type',
      'plan_id',
      'next_billing',
      'active',
      'transaction_type_id',
      'started_at',
      'expiration_date',
    ])
  })

  it('conserva un atributo anidado que no es relación', () => {
    const detail = getActionEventDetail(
      eventStub({
        name: 'Created',
        fields: { data: { id: 7, settings: { theme: 'dark' } } },
        original: [],
        changes: [],
      }),
    )

    expect(detail.rows).toContainEqual({
      key: 'settings',
      before: undefined,
      after: { theme: 'dark' },
    })
  })

  it('muestra el registro eliminado desde original, solo como valor anterior', () => {
    const detail = getActionEventDetail(
      eventStub({
        name: 'Deleted',
        fields: { data: { id: 3, date: '2026-05-07' } },
        original: { id: 3, date: '2026-05-07T06:00:00.000000Z' },
        changes: [],
      }),
    )

    expect(detail.rows).toEqual([
      { key: 'id', before: 3, after: undefined },
      { key: 'date', before: '2026-05-07T06:00:00.000000Z', after: undefined },
    ])
    expect(detail.hasBefore).toBe(true)
    expect(detail.hasAfter).toBe(false)
  })

  it('en una edición empareja cada cambio con su valor anterior', () => {
    const detail = getActionEventDetail(
      eventStub({
        name: 'Updated',
        original: { id: 28, plan_id: 3, active: true, updated_at: '2026-08-10 19:42:57' },
        changes: { plan_id: '6', updated_at: '2026-08-10 20:00:18' },
      }),
    )

    expect(detail.rows).toEqual([
      { key: 'plan_id', before: 3, after: '6' },
      { key: 'updated_at', before: '2026-08-10 19:42:57', after: '2026-08-10 20:00:18' },
    ])
    expect(detail.keys).toEqual(['plan_id'])
    expect(detail.hasBefore).toBe(true)
    expect(detail.hasAfter).toBe(true)
  })

  it('en un create de nadota usa changes y no ofrece valor anterior', () => {
    const detail = getActionEventDetail(
      eventStub({
        name: 'create',
        fields: { plan_id: '6' },
        original: null,
        changes: { id: 28, plan_id: 6 },
      }),
    )

    expect(detail.rows).toEqual([
      { key: 'id', before: undefined, after: 28 },
      { key: 'plan_id', before: undefined, after: 6 },
    ])
    expect(detail.keys).toEqual(['plan_id'])
    expect(detail.hasBefore).toBe(false)
  })

  it('no inventa detalle para una edición que no cambió nada', () => {
    const detail = getActionEventDetail(
      eventStub({
        name: 'Updated',
        fields: { data: { id: 28, plan_id: 3 } },
        original: { id: 28, plan_id: 3 },
        changes: [],
      }),
    )

    expect(detail.rows).toEqual([])
    expect(detail.keys).toEqual([])
  })
})

describe('getActionEventDetail en eventos de relación', () => {
  /** Descuentos de una suscripción: el backend guarda el nombre de cada id en `fields.labels`. */
  const discountsSynced = eventStub({
    name: 'sync',
    fields: {
      relation: 'discounts',
      source: 'web-api.subscriptions.attach-discounts',
      labels: { '7': 'Beca hermanos', '2': 'Beca vieja' },
    },
    original: { attached_before: [2] },
    changes: { attached: [7], detached: [2] },
  })

  it('muestra el nombre guardado en fields.labels en vez del id', () => {
    expect(getActionEventDetail(discountsSynced).rows).toEqual([
      { key: 'attached', before: undefined, after: 'Beca hermanos' },
      { key: 'detached', before: undefined, after: 'Beca vieja' },
      { key: 'attached_before', before: 'Beca vieja', after: undefined },
    ])
  })

  it('omite las operaciones que no tocaron ningún registro', () => {
    const detail = getActionEventDetail(
      eventStub({
        name: 'sync',
        fields: { relation: 'discounts' },
        original: null,
        changes: { attached: [], detached: [2], updated: [] },
      }),
    )

    expect(detail.rows).toEqual([{ key: 'detached', before: undefined, after: '2' }])
  })

  it('cae al id cuando el evento no trae etiqueta para ese registro', () => {
    const detail = getActionEventDetail(
      eventStub({
        name: 'attach',
        fields: { relation: 'creditCards', labels: { '3': 'VISA ****4242' } },
        original: null,
        changes: { attached: [3, 9] },
      }),
    )

    expect(detail.rows).toEqual([{ key: 'attached', before: undefined, after: 'VISA ****4242, 9' }])
    expect(detail.hasBefore).toBe(false)
  })
})

describe('getActionEventActor', () => {
  it('usa el usuario del panel cuando el evento lo trae', () => {
    expect(getActionEventActor(eventStub({}))).toEqual({
      kind: 'user',
      name: 'Administrador de MarketAid',
      email: 'admin@schoolaid.app',
      process: null,
    })
  })

  it('identifica al cliente por fields.actor cuando no hay usuario de panel', () => {
    const actor = getActionEventActor(
      eventStub({
        user: null,
        fields: { relation: 'creditCards', actor: { type: 'App\\Models\\Family', id: 123 } },
      }),
    )

    expect(actor).toEqual({ kind: 'actor', name: 'Family #123', email: null, process: null })
  })

  it('nombra el proceso cuando el cambio lo hizo el sistema', () => {
    const actor = getActionEventActor(
      eventStub({
        user: null,
        fields: { actor: { type: 'system', process: 'App\\Jobs\\ProcessSubscriptionPayment' } },
      }),
    )

    expect(actor).toEqual({
      kind: 'system',
      name: null,
      email: null,
      process: 'App\\Jobs\\ProcessSubscriptionPayment',
    })
  })

  it('lo atribuye al sistema cuando no hay usuario ni actor', () => {
    expect(getActionEventActor(eventStub({ user: null })).kind).toBe('system')
  })

  it('lo atribuye al sistema cuando el usuario llega sin id', () => {
    const actor = getActionEventActor(eventStub({ user: { id: null, name: 'System' } }))

    expect(actor.kind).toBe('system')
  })
})

describe('normalizeActionName', () => {
  it.each([
    ['Created', 'create'],
    ['Updated', 'update'],
    ['Deleted', 'delete'],
    ['Restored', 'restore'],
    ['Force Deleted', 'forceDelete'],
    ['create', 'create'],
    ['forceDelete', 'forceDelete'],
    ['Update', 'update'],
    ['Attach', 'attach'],
    ['sync', 'sync'],
  ])('reconoce %s como %s', (name, expected) => {
    expect(normalizeActionName(name)).toBe(expected)
  })

  it('devuelve tal cual un nombre que no conoce', () => {
    expect(normalizeActionName('action:approve-registration-request-actions')).toBe(
      'action:approve-registration-request-actions',
    )
  })
})

describe('isHiddenActionEvent', () => {
  it('esconde la fila de auditoría que falló al guardarse (la edición sí se hizo)', () => {
    const failedAudit = eventStub({
      name: 'update',
      status: 'failed',
      exception:
        "SQLSTATE[23000]: Integrity constraint violation: 1048 Column 'exception' cannot be null (Connection: tenant, SQL: insert into `action_events` ...",
    })
    expect(isHiddenActionEvent(failedAudit)).toBe(true)
  })

  it.each([
    ['la de 2.1.9, sin el nombre de la tabla', 'update', 'Illuminate\\Database\\QueryException: SQLSTATE[22001] 1406'],
    ['la de un adjunto', 'attach', 'SQLSTATE[22001] 1406'],
    ['la vaciada', 'Updated', null],
    ['la de una acción, con su marca', 'action:close', 'SQLSTATE[22001] 1406 (action_events)'],
  ])('esconde también %s', (_case, name, exception) => {
    expect(isHiddenActionEvent(eventStub({ name, status: 'failed', exception }))).toBe(true)
  })

  it.each([
    ['action:close', 'Saldo insuficiente'],
    ['action:close', 'SQLSTATE[23000] 1062'],
    ['action:close', null],
    ['Enviar recordatorio', 'Saldo insuficiente'],
  ])('muestra un fallo real de la acción: %s, %s', (name, exception) => {
    expect(isHiddenActionEvent(eventStub({ name, status: 'failed', exception }))).toBe(false)
  })

  it('esconde ediciones que solo tocan columnas técnicas', () => {
    expect(isHiddenActionEvent(eventStub({ changes: { remember_token: 'x' } }))).toBe(true)
    expect(isHiddenActionEvent(eventStub({ changes: { updated_at: 'x', remember_token: 'y' } }))).toBe(true)
  })

  it('muestra ediciones con algún campo real, y crear/eliminar aunque no traigan cambios', () => {
    expect(isHiddenActionEvent(eventStub({ changes: { name: 'Ana', updated_at: 'x' } }))).toBe(false)
    expect(isHiddenActionEvent(eventStub({ changes: [] }))).toBe(false)
    expect(isHiddenActionEvent(eventStub({ name: 'Created', changes: [] }))).toBe(false)
  })
})

describe('actionFailureReason', () => {
  it('es lo que escribió la app', () => {
    expect(actionFailureReason(eventStub({ exception: ' Saldo insuficiente ' }))).toBe('Saldo insuficiente')
  })

  it.each([
    'SQLSTATE[23000] 1062',
    'Illuminate\\Database\\QueryException: SQLSTATE[22001] 1406',
    "SQLSTATE[22001]: 1406 Data too long (Connection: tenant, SQL: update `people` set `email` = 'a@b.test')",
    'could not find driver (Connection: tenant, SQL: select 1)',
    'Database error',
    '',
    null,
    undefined,
  ])('un error de la base de datos no se muestra: %s', (exception) => {
    expect(actionFailureReason(eventStub({ exception }))).toBeNull()
  })
})

describe('dedupeActionEvents', () => {
  it('junta la pareja Updated/update de la misma edición y se queda con la de más detalle', () => {
    const app = eventStub({ id: 10, name: 'Updated', createdAt: '2026-10-06 17:29:50', changes: { name: 'Admin', updated_at: 'x' }, original: { name: 'Admin X', updated_at: 'y' } })
    const nadota = eventStub({ id: 9, name: 'update', createdAt: '2026-10-06 17:29:48', changes: { name: 'Admin' } })
    const result = dedupeActionEvents([app, nadota])
    expect(result.map((e) => e.id)).toEqual([10])
  })

  it('no junta ediciones de campos distintos ni separadas en el tiempo', () => {
    const a = eventStub({ id: 3, createdAt: '2026-10-06 17:29:50', changes: { name: 'A' } })
    const b = eventStub({ id: 2, createdAt: '2026-10-06 17:29:49', changes: { locale: 'es' } })
    const c = eventStub({ id: 1, createdAt: '2026-10-06 17:20:00', changes: { locale: 'es' } })
    expect(dedupeActionEvents([a, b, c]).map((e) => e.id)).toEqual([3, 2, 1])
  })
})
