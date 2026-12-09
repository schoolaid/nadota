<script setup lang="ts">
import { computed, type Component } from 'vue'
import type { FilterFieldConfig, FiltersObject } from '../types'
import { getVisibleFieldsByLocation } from '../utils/filterHelpers'

// Import individual filter components
import FilterTextField from './filters/FilterTextField.vue'
import FilterNumberField from './filters/FilterNumberField.vue'
import FilterSelectField from './filters/FilterSelectField.vue'
import FilterSelectAsyncField from './filters/FilterSelectAsyncField.vue'
import FilterMorphToSelectAsyncField from './filters/FilterMorphToSelectAsyncField.vue'
import FilterDateField from './filters/FilterDateField.vue'
import FilterDateRangeField from './filters/FilterDateRangeField.vue'
import FilterCheckboxField from './filters/FilterCheckboxField.vue'
import FilterField from './FilterField.vue' // Fallback for other types

// Import new filter components
import FilterNumberRangeField from './filters/FilterNumberRangeField.vue'
import FilterStatusField from './filters/FilterStatusField.vue'
import FilterQuickDateField from './filters/FilterQuickDateField.vue'
import FilterBooleanField from './filters/FilterBooleanField.vue'
import FilterYearField from './filters/FilterYearField.vue'
import FilterMonthField from './filters/FilterMonthField.vue'
import FilterTimeField from './filters/FilterTimeField.vue'
import FilterTimeRangeField from './filters/FilterTimeRangeField.vue'
import FilterWeekDayField from './filters/FilterWeekDayField.vue'

interface Props {
  /** Campos de filtros a mostrar */
  fields: FilterFieldConfig[]

  /** Objeto de filtros actual */
  filters: FiltersObject

  /** Ubicación de los filtros (quick/advanced) */
  location?: 'quick' | 'advanced'

  /** Modo compacto */
  compact?: boolean

  /** Mostrar labels */
  showLabel?: boolean

  /** Layout del wrapper */
  variant?: 'default' | 'card' | 'dropdown'

  /** Clases CSS personalizadas */
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  location: 'quick',
  compact: false,
  showLabel: true,
  variant: 'default',
})

const emit = defineEmits<{
  'update:filters': [filters: Partial<FiltersObject>]
}>()

// Obtener campos visibles según la ubicación
const visibleFields = computed(() => {
  if (props.location) {
    return getVisibleFieldsByLocation(props.fields, props.location, props.filters)
  }
  return props.fields
})

// Mapeo de tipos de filtro a componentes
const filterComponentMap: Record<string, Component> = {
  text: FilterTextField,
  number: FilterNumberField,
  numberRange: FilterNumberRangeField,
  select: FilterSelectField,
  selectAsync: FilterSelectAsyncField,
  morphToSelectAsync: FilterMorphToSelectAsyncField,
  date: FilterDateField,
  dateRange: FilterDateRangeField,
  quickDate: FilterQuickDateField,
  year: FilterYearField,
  month: FilterMonthField,
  time: FilterTimeField,
  timeRange: FilterTimeRangeField,
  weekDay: FilterWeekDayField,
  status: FilterStatusField,
  checkbox: FilterCheckboxField,
  boolean: FilterBooleanField,
}

// Obtener componente para un tipo de filtro
const getFilterComponent = (field: FilterFieldConfig): Component => {
  return filterComponentMap[field.type] || FilterField
}

// Manejar actualización de filtro
const handleFilterUpdate = (key: string, value: any) => {
  emit('update:filters', { [key]: value })
}

// Manejar actualización de dateRange
const handleDateRangeUpdate = (keyFrom: string, keyTo: string, dateFrom?: any, dateTo?: any) => {
  emit('update:filters', {
    [keyFrom]: dateFrom,
    [keyTo]: dateTo,
  })
}

// Manejar actualización de numberRange
const handleNumberRangeUpdate = (
  keyFrom: string,
  keyTo: string,
  valueFrom?: number,
  valueTo?: number,
) => {
  emit('update:filters', {
    [keyFrom]: valueFrom,
    [keyTo]: valueTo,
  })
}

// Manejar actualización de timeRange
const handleTimeRangeUpdate = (
  keyFrom: string,
  keyTo: string,
  timeFrom?: string,
  timeTo?: string,
) => {
  emit('update:filters', {
    [keyFrom]: timeFrom,
    [keyTo]: timeTo,
  })
}

// Manejar actualización de quickDate (preset + fechas)
const handleQuickDateUpdate = (
  key: string,
  keyFrom: string,
  keyTo: string,
  preset?: string,
  dateFrom?: string,
  dateTo?: string,
) => {
  emit('update:filters', {
    [key]: preset,
    [keyFrom]: dateFrom,
    [keyTo]: dateTo,
  })
}

// Clases CSS según el variant
const wrapperClasses = computed(() => {
  const base = 'filters-wrapper'
  const variantClasses = {
    default: 'flex flex-wrap items-center gap-3',
    card: 'p-4 rounded-lg bg-card shadow-sm space-y-4',
    dropdown: 'space-y-4',
  }

  return `${base} ${variantClasses[props.variant]} ${props.class || ''}`
})

// Clases para el grid según el variant
const gridClasses = computed(() => {
  if (props.variant === 'dropdown') {
    // Una columna en móvil: el dropdown mide lo que la pantalla y a dos columnas los
    // selects quedaban en ~150px con el valor cortado.
    return 'grid grid-cols-1 sm:grid-cols-2 gap-4'
  }
  if (props.variant === 'card') {
    return 'grid grid-cols-1 md:grid-cols-2 gap-4'
  }
  return 'flex flex-wrap items-center gap-2'
})
</script>

<template>
  <div :class="wrapperClasses">
    <template v-if="variant === 'dropdown' || variant === 'card'">
      <!-- Grid layout para dropdown y card -->
      <div :class="gridClasses">
        <template v-for="field in visibleFields" :key="field.key">
          <!-- Date Range - Full Width -->
          <div
            v-if="field.type === 'dateRange'"
            :class="variant === 'dropdown' ? 'sm:col-span-2' : 'col-span-1 md:col-span-2'"
          >
            <FilterDateRangeField
              :field="field"
              :date-from="filters[field.keyFrom]"
              :date-to="filters[field.keyTo]"
              :compact="compact"
              :show-label="showLabel"
              @update:date-from="
                handleDateRangeUpdate(field.keyFrom, field.keyTo, $event, filters[field.keyTo])
              "
              @update:date-to="
                handleDateRangeUpdate(field.keyFrom, field.keyTo, filters[field.keyFrom], $event)
              "
            />
          </div>

          <!-- Number Range - Full Width -->
          <div
            v-else-if="field.type === 'numberRange'"
            :class="variant === 'dropdown' ? 'sm:col-span-2' : 'col-span-1 md:col-span-2'"
          >
            <FilterNumberRangeField
              :field="field"
              :value-from="filters[field.keyFrom]"
              :value-to="filters[field.keyTo]"
              :compact="compact"
              :show-label="showLabel"
              @update:value-from="
                handleNumberRangeUpdate(field.keyFrom, field.keyTo, $event, filters[field.keyTo])
              "
              @update:value-to="
                handleNumberRangeUpdate(field.keyFrom, field.keyTo, filters[field.keyFrom], $event)
              "
            />
          </div>

          <!-- Time Range - Full Width -->
          <div
            v-else-if="field.type === 'timeRange'"
            :class="variant === 'dropdown' ? 'sm:col-span-2' : 'col-span-1 md:col-span-2'"
          >
            <FilterTimeRangeField
              :field="field"
              :time-from="filters[field.keyFrom]"
              :time-to="filters[field.keyTo]"
              :compact="compact"
              :show-label="showLabel"
              @update:time-from="
                handleTimeRangeUpdate(field.keyFrom, field.keyTo, $event, filters[field.keyTo])
              "
              @update:time-to="
                handleTimeRangeUpdate(field.keyFrom, field.keyTo, filters[field.keyFrom], $event)
              "
            />
          </div>

          <!-- Quick Date - Full Width -->
          <div
            v-else-if="field.type === 'quickDate'"
            :class="variant === 'dropdown' ? 'sm:col-span-2' : 'col-span-1 md:col-span-2'"
          >
            <FilterQuickDateField
              :field="field"
              :model-value="filters[field.key]"
              :date-from="filters[field.keyFrom]"
              :date-to="filters[field.keyTo]"
              :compact="compact"
              :show-label="showLabel"
              @update:model-value="
                handleQuickDateUpdate(
                  field.key,
                  field.keyFrom,
                  field.keyTo,
                  $event,
                  filters[field.keyFrom],
                  filters[field.keyTo],
                )
              "
              @update:date-from="
                handleQuickDateUpdate(
                  field.key,
                  field.keyFrom,
                  field.keyTo,
                  filters[field.key],
                  $event,
                  filters[field.keyTo],
                )
              "
              @update:date-to="
                handleQuickDateUpdate(
                  field.key,
                  field.keyFrom,
                  field.keyTo,
                  filters[field.key],
                  filters[field.keyFrom],
                  $event,
                )
              "
            />
          </div>

          <!-- DateTime, Tags, WeekDay - Full Width -->
          <div
            v-else-if="
              field.type === 'datetime' || field.type === 'tags' || field.type === 'weekDay'
            "
            :class="variant === 'dropdown' ? 'sm:col-span-2' : 'col-span-1 md:col-span-2'"
          >
            <component
              :is="getFilterComponent(field)"
              :field="field"
              :model-value="filters[field.key]"
              :all-filters="filters"
              :show-label="showLabel"
              @update:model-value="handleFilterUpdate(field.key, $event)"
            />
          </div>

          <!-- Regular Fields - Half Width -->
          <div v-else>
            <component
              :is="getFilterComponent(field)"
              :field="field"
              :model-value="filters[field.key]"
              :all-filters="filters"
              :compact="compact"
              :show-label="showLabel"
              @update:model-value="handleFilterUpdate(field.key, $event)"
            />
          </div>
        </template>
      </div>
    </template>

    <template v-else>
      <!-- Flex layout para default (quick filters) -->
      <template v-for="field in visibleFields" :key="field.key">
        <!-- Date Range -->
        <FilterDateRangeField
          v-if="field.type === 'dateRange'"
          :field="field"
          :date-from="filters[field.keyFrom]"
          :date-to="filters[field.keyTo]"
          :compact="compact"
          :show-label="showLabel"
          @update:date-from="
            handleDateRangeUpdate(field.keyFrom, field.keyTo, $event, filters[field.keyTo])
          "
          @update:date-to="
            handleDateRangeUpdate(field.keyFrom, field.keyTo, filters[field.keyFrom], $event)
          "
        />

        <!-- Number Range -->
        <FilterNumberRangeField
          v-else-if="field.type === 'numberRange'"
          :field="field"
          :value-from="filters[field.keyFrom]"
          :value-to="filters[field.keyTo]"
          :compact="compact"
          :show-label="showLabel"
          @update:value-from="
            handleNumberRangeUpdate(field.keyFrom, field.keyTo, $event, filters[field.keyTo])
          "
          @update:value-to="
            handleNumberRangeUpdate(field.keyFrom, field.keyTo, filters[field.keyFrom], $event)
          "
        />

        <!-- Time Range -->
        <FilterTimeRangeField
          v-else-if="field.type === 'timeRange'"
          :field="field"
          :time-from="filters[field.keyFrom]"
          :time-to="filters[field.keyTo]"
          :compact="compact"
          :show-label="showLabel"
          @update:time-from="
            handleTimeRangeUpdate(field.keyFrom, field.keyTo, $event, filters[field.keyTo])
          "
          @update:time-to="
            handleTimeRangeUpdate(field.keyFrom, field.keyTo, filters[field.keyFrom], $event)
          "
        />

        <!-- Quick Date -->
        <FilterQuickDateField
          v-else-if="field.type === 'quickDate'"
          :field="field"
          :model-value="filters[field.key]"
          :date-from="filters[field.keyFrom]"
          :date-to="filters[field.keyTo]"
          :compact="compact"
          :show-label="showLabel"
          @update:model-value="
            handleQuickDateUpdate(
              field.key,
              field.keyFrom,
              field.keyTo,
              $event,
              filters[field.keyFrom],
              filters[field.keyTo],
            )
          "
          @update:date-from="
            handleQuickDateUpdate(
              field.key,
              field.keyFrom,
              field.keyTo,
              filters[field.key],
              $event,
              filters[field.keyTo],
            )
          "
          @update:date-to="
            handleQuickDateUpdate(
              field.key,
              field.keyFrom,
              field.keyTo,
              filters[field.key],
              filters[field.keyFrom],
              $event,
            )
          "
        />

        <!-- Other Fields -->
        <component
          v-else
          :is="getFilterComponent(field)"
          :field="field"
          :model-value="filters[field.key]"
          :all-filters="filters"
          :compact="compact"
          :show-label="showLabel"
          @update:model-value="handleFilterUpdate(field.key, $event)"
        />
      </template>
    </template>

    <!-- Slot para filtros adicionales -->
    <slot name="additional-filters"></slot>
  </div>
</template>
