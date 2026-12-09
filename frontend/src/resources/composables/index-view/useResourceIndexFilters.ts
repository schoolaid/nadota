import { useI18n } from 'vue-i18n'
import { useGetFiltersResource } from '@/modules/resources/composables/useGetFiltersResource'
import { useResourceFiltersAdapter } from '@/modules/resources/adapters/filters'
import { useResourceIndexRepository } from './useResourceIndexRepository'

/**
 * Composable para obtener y adaptar los filtros de recursos para DynamicFilters
 * 
 * @example
 * ```ts
 * const { dynamicFiltersConfig, filters, isLoading } = useResourceIndexFilters()
 * 
 * // Usar en DynamicFilters
 * <DynamicFilters 
 *   :config="dynamicFiltersConfig" 
 *   v-model:filters="appliedFilters" 
 * />
 * ```
 */
export function useResourceIndexFilters(options: {
  applyMode?: 'auto' | 'manual'
  debounceTime?: number
  showApplyButton?: boolean
  showClearButton?: boolean
  defaultLocation?: 'quick' | 'advanced'
} = {}) {
  const { t } = useI18n()
  const { resourceName } = useResourceIndexRepository()

  // Obtener filtros de la API
  const { filters, isLoading, error } = useGetFiltersResource(resourceName)

  // Adaptar filtros a DynamicFilters con traducción
  // Usar modo manual para que el botón de aplicar funcione
  const { dynamicFiltersConfig } = useResourceFiltersAdapter(filters, {
    baseUrl: '', // La API ya retorna URLs completas
    translateFn: (key: string, params?: Record<string, unknown>) => (params ? t(key, params) : t(key)), // Traducir las keys de i18n (con sus parámetros)
    applyMode: 'manual', // Modo manual para usar el botón de aplicar
    showApplyButton: false, // Los botones están en el dropdown
    showClearButton: false, // Los botones están en el dropdown
    ...options
  })

  return {
    dynamicFiltersConfig,
    filters,
    isLoading,
    error
  }
}

