/**
 * Componentes individuales de filtros
 * Cada tipo de filtro tiene su propio componente para mejor escalabilidad
 */

// Basic filters
export { default as FilterTextField } from './FilterTextField.vue'
export { default as FilterNumberField } from './FilterNumberField.vue'
export { default as FilterNumberRangeField } from './FilterNumberRangeField.vue'
export { default as FilterCheckboxField } from './FilterCheckboxField.vue'
export { default as FilterBooleanField } from './FilterBooleanField.vue'

// Select filters
export { default as FilterSelectField } from './FilterSelectField.vue'
export { default as FilterSelectAsyncField } from './FilterSelectAsyncField.vue'
export { default as FilterMorphToSelectAsyncField } from './FilterMorphToSelectAsyncField.vue'
export { default as FilterStatusField } from './FilterStatusField.vue'

// Date/Time filters
export { default as FilterDateField } from './FilterDateField.vue'
export { default as FilterDateRangeField } from './FilterDateRangeField.vue'
export { default as FilterQuickDateField } from './FilterQuickDateField.vue'
export { default as FilterYearField } from './FilterYearField.vue'
export { default as FilterMonthField } from './FilterMonthField.vue'
export { default as FilterTimeField } from './FilterTimeField.vue'
export { default as FilterTimeRangeField } from './FilterTimeRangeField.vue'
export { default as FilterWeekDayField } from './FilterWeekDayField.vue'

// Text display components
export { default as FilterTitleField } from './FilterTitleField.vue'
export { default as FilterParagraphField } from './FilterParagraphField.vue'

