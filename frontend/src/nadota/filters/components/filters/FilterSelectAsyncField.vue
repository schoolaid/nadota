<script setup lang="ts">
import { computed } from 'vue'
import { SelectAsync } from '@/modules/nadota/ui/select-async'
import { Label } from '@/modules/nadota/ui/label'
import type { SelectAsyncFilterFieldConfig } from '../../types'
import { useFilterLabel } from '../../composables/useFilterLabel'

interface Props {
  field: SelectAsyncFilterFieldConfig
  modelValue?: string | number
  allFilters?: Record<string, any>
  compact?: boolean
  showLabel?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  compact: false,
  showLabel: true,
  allFilters: () => ({})
})

const emit = defineEmits<{
  'update:modelValue': [value: string | number | undefined]
}>()

const translatedLabel = useFilterLabel(() => props.field.label)

// Computed URL for async selects that supports dependencies
const computedOptionsUrl = computed(() => {
  const baseUrl = typeof props.field.optionsUrl === 'function'
    ? props.field.optionsUrl()
    : props.field.optionsUrl

  const dependsOn = props.field.dependsOn

  // If no dependency, return base URL
  if (!dependsOn) return baseUrl

  // Get the value of the dependent field
  const dependentValue = props.allFilters[dependsOn]

  // If dependency has no value and field is not optional, return empty URL
  if (!dependentValue && !props.field.optional) {
    return ''
  }

  // If no value but optional, return base URL
  if (!dependentValue && props.field.optional) {
    return baseUrl
  }

  // Build URL with filter parameters
  // If filtersToSend is provided, use it to send multiple parameters
  if (props.field.filtersToSend && props.field.filtersToSend.length > 0) {
    const params = new URLSearchParams()

    props.field.filtersToSend.forEach(filterKey => {
      const value = props.allFilters[filterKey]
      if (value !== undefined && value !== null && value !== '') {
        params.append(filterKey, String(value))
      }
    })

    const queryString = params.toString()
    if (queryString) {
      const separator = baseUrl.includes('?') ? '&' : '?'
      return `${baseUrl}${separator}${queryString}`
    }

    // If no parameters were added and field is not optional, return empty URL
    if (!props.field.optional) {
      return ''
    }

    return baseUrl
  }

  // Legacy: single parameter using filterParam or dependsOn
  const filterParam = props.field.filterParam || dependsOn
  const separator = baseUrl.includes('?') ? '&' : '?'

  return `${baseUrl}${separator}${filterParam}=${dependentValue}`
})

// Check if select is disabled due to dependency
const isDisabledByDependency = computed(() => {
  if (!props.field.dependsOn) return false
  const dependentValue = props.allFilters[props.field.dependsOn]
  return !dependentValue && !props.field.optional
})

// Computed initial value ID for preloading
const computedInitialValueId = computed(() => {
  if (!props.field.initialValueId) return undefined
  return typeof props.field.initialValueId === 'function'
    ? props.field.initialValueId()
    : props.field.initialValueId
})
</script>

<template>
  <div class="space-y-2">
    <Label
      v-if="showLabel"
      :for="field.key"
      class="text-xs"
    >
      {{ translatedLabel }}
      <span v-if="field.required" class="text-destructive">*</span>
    </Label>

    <SelectAsync
      :id="field.key"
      :model-value="modelValue"
      @update:model-value="emit('update:modelValue', $event)"
      :options-url="computedOptionsUrl"
      :placeholder="field.placeholder"
      :search-placeholder="field.searchPlaceholder"
      :clearable="field.clearable"
      :disabled="field.disabled || isDisabledByDependency"
      :initial-value-id="computedInitialValueId"
      :search-hint="field.searchHint"
      :class="[compact ? 'h-8 text-xs' : '', field.class]"
    />
  </div>
</template>

