/**
 * IndexView - Vista de tabla con ordenamiento, paginación, actions y selección
 *
 * @example
 * ```vue
 * <IndexView
 *   :repository="repository"
 *   :config="{
 *     columns: [...],
 *     rowActions: [...],
 *     bulkActions: [...],
 *     selectable: true
 *   }"
 * />
 * ```
 *
 * @example Con API Actions
 * ```vue
 * <IndexView
 *   :repository="repository"
 *   :config="indexConfig"
 *   :api-actions="{
 *     enabled: true,
 *     actions: apiActions,
 *     isExecuting: false,
 *     executeAction: (key, payload) => executeAction(key, payload)
 *   }"
 * />
 * ```
 */

// Componente principal
export { default as IndexView } from './IndexView.vue'

// Composables (para uso externo si es necesario)
export { useIndexSort } from './composables/useIndexSort'
export { useIndexActions } from './composables/useIndexActions'
export { useIndexSelection } from './composables/useIndexSelection'
export { useIndexPolling } from './composables/useIndexPolling'

// Componentes (para uso externo si es necesario)
export { default as IndexTableActions } from './components/IndexTableActions.vue'
export { default as IndexBulkActions } from './components/IndexBulkActions.vue'
export { default as IndexActionConfirmDialog } from './components/IndexActionConfirmDialog.vue'
export { default as IndexActionFormDialog } from './components/IndexActionFormDialog.vue'
