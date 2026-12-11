import type { ApiAction } from '@/modules/nadota/types/ActionTypes'

/** Las acciones del API que ofrece una fila: las que se ven en el listado y no son standalone. */
export const rowApiActions = (actions: ApiAction[]): ApiAction[] =>
  actions.filter((action) => action.showOnIndex && !action.standalone)

/**
 * Las que ofrece una selección: las de la fila, menos las que operan sobre una sola (`singleOnly`,
 * p. ej. una con vista previa por registro). El servidor rechaza la selección igual; esto las saca
 * de la barra de acciones masivas.
 */
export const bulkApiActions = (actions: ApiAction[]): ApiAction[] =>
  rowApiActions(actions).filter((action) => !action.singleOnly)
