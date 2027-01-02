import type { ActionEvent } from '@/modules/nadota/types/ActionEvent'

export interface ActionEventDetailRow {
  key: string
  before: unknown
  after: unknown
}

export interface ActionEventDetail {
  /** Filas de la tabla de detalle */
  rows: ActionEventDetailRow[]
  /** Campos que se resumen en la tarjeta (sin id ni timestamps) */
  keys: string[]
  hasBefore: boolean
  hasAfter: boolean
}

export interface ActionEventActor {
  kind: 'user' | 'actor' | 'system'
  name: string | null
  email: string | null
  /** Qué proceso del sistema hizo el cambio (job, comando o ruta del webhook); solo en `system`. */
  process: string | null
}

type Attributes = Record<string, unknown>

const META_KEYS = ['id', 'created_at', 'updated_at']

/**
 * `action_events` la escriben dos fuentes con nombres distintos para lo mismo: el listener de la
 * app (`Created`, `Force Deleted`) y el paquete nadota (`create`, `forceDelete`); en tenants
 * viejos quedan además filas de Nova (`Create`).
 */
const ACTION_ALIASES: Record<string, string> = {
  create: 'create',
  created: 'create',
  update: 'update',
  updated: 'update',
  delete: 'delete',
  deleted: 'delete',
  restore: 'restore',
  restored: 'restore',
  forcedelete: 'forceDelete',
  forcedeleted: 'forceDelete',
  attach: 'attach',
  detach: 'detach',
  sync: 'sync',
}

/**
 * Lleva el nombre de la acción a su forma canónica. Un nombre que no conoce
 * (`action:<key>`, nombres libres) vuelve tal cual.
 */
export function normalizeActionName(name: string): string {
  return ACTION_ALIASES[name.toLowerCase().replace(/[\s_-]/g, '')] ?? name
}

/**
 * El backend serializa un arreglo PHP vacío como `[]`, no como `{}`: un `original` o `changes`
 * sin datos llega como arreglo y no debe contar como "hay valores".
 */
function toAttributes(value: unknown): Attributes | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return Object.keys(value).length > 0 ? (value as Attributes) : null
}

/**
 * `fields.data` es el `toArray()` del modelo, que arrastra las relaciones que estuvieran cargadas
 * (`plan` junto a `plan_id`). No son atributos del registro.
 */
function isLoadedRelation(key: string, value: unknown, attributes: Attributes): boolean {
  return typeof value === 'object' && value !== null && `${key}_id` in attributes
}

/**
 * Quién hizo el cambio. Un cliente (app de clientes / móvil) no es usuario del panel: el evento
 * llega con `user: null` y su identidad en `fields.actor`, sin nombre. Un cambio del sistema (cobro
 * nocturno, webhook, job) llega con `fields.actor = {type: 'system', process}`.
 */
export function getActionEventActor(event: ActionEvent): ActionEventActor {
  if (event.user && event.user.id !== null) {
    return { kind: 'user', name: event.user.name || null, email: event.user.email || null, process: null }
  }

  const actor = toAttributes(toAttributes(event.fields)?.actor)
  if (actor?.type && actor.type !== 'system' && actor.id != null) {
    const model = String(actor.type).split('\\').pop()
    return { kind: 'actor', name: `${model} #${actor.id}`, email: null, process: null }
  }

  const process = actor?.type === 'system' && typeof actor.process === 'string' ? actor.process : null
  return { kind: 'system', name: null, email: null, process: process || null }
}

const RELATION_ACTIONS = ['attach', 'detach', 'sync']

/**
 * Los eventos de relación guardan ids. El nombre de cada uno viene en `fields.labels` (fijado al
 * momento del evento, sobrevive a que el registro se renombre o se borre).
 */
function labelIds(value: unknown, labels: Attributes | null): string {
  const ids = Array.isArray(value) ? value : [value]
  return ids.map((id) => labels?.[String(id)] ?? id).join(', ')
}

function touchedKeys(attributes: Attributes | null): string[] {
  return Object.keys(attributes ?? {}).filter((key) => {
    const value = attributes?.[key]
    return !Array.isArray(value) || value.length > 0
  })
}

function relationDetail(event: ActionEvent, changes: Attributes): ActionEventDetail {
  const original = toAttributes(event.original)
  const labels = toAttributes(toAttributes(event.fields)?.labels)
  const changed = touchedKeys(changes)
  const previous = touchedKeys(original).filter((key) => !(key in changes))

  const rows = [
    ...changed.map((key) => ({ key, before: undefined, after: labelIds(changes[key], labels) })),
    ...previous.map((key) => ({
      key,
      before: labelIds(original?.[key], labels),
      after: undefined,
    })),
  ]

  return { rows, keys: changed, hasBefore: previous.length > 0, hasAfter: true }
}

function snapshotOf(event: ActionEvent, action: string): Attributes | null {
  const recorded = toAttributes(toAttributes(event.fields)?.data)

  if (action === 'create') return recorded
  if (action === 'delete' || action === 'forceDelete') {
    return toAttributes(event.original) ?? recorded
  }
  return null
}

/**
 * Resuelve qué mostrar como detalle de un evento.
 *
 * Una edición trae lo modificado en `changes`. Al crear o eliminar, el listener de la app deja
 * `changes` vacío y el registro queda en `fields.data` / `original`: se muestra esa foto.
 */
export function getActionEventDetail(event: ActionEvent): ActionEventDetail {
  const changes = toAttributes(event.changes)
  const original = toAttributes(event.original)
  const action = normalizeActionName(event.name)

  if (changes && RELATION_ACTIONS.includes(action)) return relationDetail(event, changes)

  if (changes) {
    const rows = Object.keys(changes).map((key) => ({
      key,
      before: original?.[key],
      after: changes[key],
    }))
    const keys = rows
      .filter((row) => !META_KEYS.includes(row.key))
      .filter((row) => !original || row.after !== row.before)
      .map((row) => row.key)

    return { rows, keys, hasBefore: !!original, hasAfter: true }
  }

  const snapshot = snapshotOf(event, action)
  if (!snapshot) return { rows: [], keys: [], hasBefore: false, hasAfter: false }

  const removed = action !== 'create'
  const rows = Object.keys(snapshot)
    .filter((key) => !isLoadedRelation(key, snapshot[key], snapshot))
    .map((key) => ({
      key,
      before: removed ? snapshot[key] : undefined,
      after: removed ? undefined : snapshot[key],
    }))

  return {
    rows,
    keys: rows.map((row) => row.key).filter((key) => !META_KEYS.includes(key)),
    hasBefore: removed,
    hasAfter: !removed,
  }
}

/** Columnas que se mueven solas (login, timestamps): un cambio que solo toca estas no es del usuario. */
const TECHNICAL_KEYS = new Set(['remember_token', 'updated_at', 'created_at'])

/** Columna que se mueve sola: no se lista como cambio del usuario. */
export function isTechnicalKey(key: string): boolean {
  return TECHNICAL_KEYS.has(key)
}

/**
 * Filas del historial que no le dicen nada a quien lo lee y por eso no se muestran:
 * - **Auditoría fallida:** la fila del historial que no se pudo guardar queda como `failed`, pero el cambio sí
 *   se hizo. Se reconoce por el nombre de la tabla en su texto (el SQL de antes de 2.1.9, o la marca
 *   `(action_events)`) o, en un crear/editar/eliminar, por su nombre: esas filas solo quedan `failed` así.
 *   El nombre solo no basta en una `action:<key>`: ahí `failed` también es la acción que falló.
 * - **Cambios técnicos:** una edición cuyos únicos cambios son `remember_token`/timestamps (cada
 *   inicio de sesión de un usuario deja una).
 */
export function isHiddenActionEvent(event: ActionEvent): boolean {
  if (event.status === 'failed' && ((event.exception ?? '').includes('action_events') || isRecordChange(event))) return true
  if (normalizeActionName(event.name) === 'update') {
    const changes = toAttributes(event.changes)
    const keys = changes ? Object.keys(changes) : []
    if (keys.length > 0 && keys.every((key) => TECHNICAL_KEYS.has(key))) return true
  }
  return false
}

/** Un cambio del registro (crear, editar, adjuntar…), no una acción de la app. */
function isRecordChange(event: ActionEvent): boolean {
  return Object.values(ACTION_ALIASES).includes(normalizeActionName(event.name))
}

/**
 * El motivo de una acción fallida, para mostrarlo: lo que escribió la app, o `null` si es un error de la base
 * de datos (sus códigos no le dicen nada a quien lo lee, y un servidor anterior a 2.1.11 manda el SQL entero).
 */
export function actionFailureReason(event: ActionEvent): string | null {
  const reason = event.exception?.trim()
  return !reason || /SQLSTATE\[|\bSQL: |^Database error\b/.test(reason) ? null : reason
}

/** Segundos de diferencia con que el listener de la app y nadota registran la misma edición. */
const PAIR_WINDOW_MS = 3000

function userKeys(event: ActionEvent): string {
  return getActionEventDetail(event)
    .keys.filter((key) => !TECHNICAL_KEYS.has(key))
    .sort()
    .join('|')
}

/**
 * Junta las parejas viejas: una edición hecha por nadota-api quedó registrada dos veces (`Updated`
 * del listener de la app + `update` de nadota), con la misma acción y los mismos campos con segundos
 * de diferencia. Se queda la que trae más detalle. La lista llega ordenada (más reciente primero).
 */
export function dedupeActionEvents(events: ActionEvent[]): ActionEvent[] {
  const result: ActionEvent[] = []
  for (const event of events) {
    const previous = result[result.length - 1]
    const isPair =
      previous !== undefined &&
      previous.status === event.status &&
      normalizeActionName(previous.name) === normalizeActionName(event.name) &&
      Math.abs(new Date(previous.createdAt).getTime() - new Date(event.createdAt).getTime()) <=
        PAIR_WINDOW_MS &&
      userKeys(previous) === userKeys(event)
    if (!isPair) {
      result.push(event)
      continue
    }
    if (getActionEventDetail(event).rows.length > getActionEventDetail(previous).rows.length) {
      result[result.length - 1] = event
    }
  }
  return result
}
