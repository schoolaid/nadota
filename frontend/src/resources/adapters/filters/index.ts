/**
 * Adapters para convertir filtros de recursos a DynamicFilters
 */

export {
  convertResourceFiltersToDynamicFiltersConfig,
  useResourceFiltersAdapter
} from './useResourceFiltersAdapter'

export type {
  ResourceFilter,
  ResourceFilterOption,
  ResourceFilterProps,
  ResourceFilterKeys,
  DateTimeFilterProps
} from '@/modules/resources/interfaces/ResourceFilter'

