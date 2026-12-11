/**
 * ShowView - Vista de detalle para mostrar un recurso individual
 *
 * @example
 * ```vue
 * <ShowView
 *   :repository="repository"
 *   :resource-id="id"
 *   :config="{
 *     fields: [...],
 *     actions: [...],
 *     title: (item) => item.name
 *   }"
 * />
 * ```
 *
 * @example Con API Actions
 * ```vue
 * <ShowView
 *   :repository="repository"
 *   :resource-id="id"
 *   :config="showConfig"
 *   :api-actions="{
 *     enabled: true,
 *     actions: apiActions,
 *     isExecuting: false,
 *     executeAction: (key, payload) => repository.executeAction(key, payload)
 *   }"
 * />
 * ```
 */

// Componente principal
export { default as ShowView } from './ShowView.vue'

// Composables (para uso externo si es necesario)
export { useShowActions } from './composables/useShowActions'
export { useShowCrudActions } from './composables/useShowCrudActions'
export { useApiActions, type UseApiActionsOptions, type UseApiActionsReturn } from './composables/useApiActions'
export {
  useShowPaginatedRelation,
  type UseShowPaginatedRelationOptions,
  type UseShowPaginatedRelationResult
} from './composables/useShowPaginatedRelation'

// Componentes (para uso externo si es necesario)
export { default as ShowHeader } from './components/ShowHeader.vue'
export { default as ShowSection } from './components/ShowSection.vue'
export { default as ShowField } from './components/ShowField.vue'
export { default as ShowActionConfirmDialog } from './components/ShowActionConfirmDialog.vue'
export { default as ShowActionFormDialog } from './components/ShowActionFormDialog.vue'
export { default as ShowPaginatedRelation } from './components/ShowPaginatedRelation.vue'
