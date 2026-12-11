/**
 * CreateView - Sistema de formularios de creación genérico
 *
 * Este módulo proporciona componentes y composables para crear
 * formularios de manera declarativa y reutilizable.
 *
 * @example
 * ```vue
 * <script setup>
 * import { CreateView, type CreateViewConfig } from '@/modules/nadota/views/CreateView'
 *
 * const config: CreateViewConfig = {
 *   fields: [...],
 *   onSubmit: async (values) => { ... }
 * }
 * </script>
 *
 * <template>
 *   <CreateView :config="config" />
 * </template>
 * ```
 */

// Main component
export { default as CreateView } from './CreateView.vue'

// Sub-components
export {
  CreateFormField,
  CreateFormSection,
  CreateFormFooter
} from './components'

// Composables
export {
  useCreateSchema,
  generateSchemaFromFields,
  useCreateForm,
  type UseCreateFormOptions,
  type UseCreateFormResult,
  useCreateSubmit,
  type CreateRepository,
  type UseCreateSubmitOptions,
  type UseCreateSubmitResult
} from './composables'

// Re-export types for convenience
export type {
  CreateViewConfig,
  FormFieldConfig,
  FormSectionConfig,
  FormFooterConfig,
  FormState
} from '../../types/CreateViewConfig'
