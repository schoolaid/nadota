// Main component
export { default as DynamicFilters } from './DynamicFilters.vue'

// Sub-components
export { default as FilterField } from './components/FilterField.vue'
export { default as DateRangeField } from './components/DateRangeField.vue'
export { default as FilterActions } from './components/FilterActions.vue'
export { default as FiltersWrapper } from './components/FiltersWrapper.vue'

// Types
export type {
  FilterFieldType,
  ApplyMode,
  FilterLocation,
  DateOutputFormat,
  SelectOption,
  BaseFilterFieldConfig,
  TextFilterFieldConfig,
  NumberFilterFieldConfig,
  NumberRangeFilterFieldConfig,
  DateFilterFieldConfig,
  DateRangeFilterFieldConfig,
  DateTimeFilterFieldConfig,
  QuickDateFilterFieldConfig,
  QuickDatePreset,
  QuickDatePresetOption,
  YearFilterFieldConfig,
  MonthFilterFieldConfig,
  TimeFilterFieldConfig,
  TimeRangeFilterFieldConfig,
  WeekDayFilterFieldConfig,
  WeekDayValue,
  SelectFilterFieldConfig,
  SelectAsyncFilterFieldConfig,
  SelectMultipleFilterFieldConfig,
  SelectAsyncMultipleFilterFieldConfig,
  SelectMeilisearchFilterFieldConfig,
  StatusFilterFieldConfig,
  StatusOption,
  ToggleFilterFieldConfig,
  TagsFilterFieldConfig,
  CheckboxFilterFieldConfig,
  BooleanFilterFieldConfig,
  RadioFilterFieldConfig,
  CustomFilterFieldConfig,
  FilterFieldConfig,
  DynamicFiltersConfig,
  FiltersObject,
  VisibilityCondition,
  MultipleVisibilityConditions,
  VisibilityConditionOperator
} from './types'

// Contracts (for reference and validation)
export type {
  FilterValueContract,
  TextFilterContract,
  NumberFilterContract,
  DateFilterContract,
  DateRangeFilterContract,
  DateTimeFilterContract,
  SelectFilterContract,
  SelectAsyncFilterContract,
  SelectMultipleFilterContract,
  SelectAsyncMultipleFilterContract,
  SelectMeilisearchFilterContract,
  ToggleFilterContract,
  TagsFilterContract,
  CheckboxFilterContract,
  RadioFilterContract,
  CustomFilterContract,
  FilterTypeRequirementsMatrix,
  SelectAsyncAPIResponse,
  MeilisearchIndexSchema
} from './types/contracts'

// Utilities
export {
  getFieldsByLocation,
  getQuickFilters,
  getAdvancedFilters,
  getVisibleFieldsByLocation,
  countActiveFilters,
  isFilterActive,
  hasActiveFilters,
  clearAllFilters,
  transformValue,
  validateField,
  validateAllFields,
  normalizeValue,
  formatDateValue,
  formatDateTimeValue,
  evaluateVisibilityCondition,
  evaluateMultipleConditions,
  isFieldVisible
} from './utils/filterHelpers'

// i18n de labels (campo y opciones)
export { resolveLabel, resolveOptionLabels } from './utils/filterLabels'
export type { LabelTranslator } from './utils/filterLabels'
export { useFilterLabel, useFilterOptions, useFilterPlaceholder } from './composables/useFilterLabel'

// Adapters
export {
  createSelectAsyncField,
  createSelectAsyncMultipleField,
  createSelectMeilisearchField
} from './adapters/useSelectAdapter'
