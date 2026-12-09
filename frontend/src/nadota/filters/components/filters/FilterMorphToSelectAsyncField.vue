<script setup lang="ts">
import { computed } from 'vue'
import { SelectAsync } from '@/modules/nadota/ui/select-async'
import { Label } from '@/modules/nadota/ui/label'
import type { MorphToSelectAsyncFilterFieldConfig } from '../../types'
import { useFilterLabel } from '../../composables/useFilterLabel'

interface Props {
  field: MorphToSelectAsyncFilterFieldConfig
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

// Get the value of the morphType field (dependsOn)
const morphTypeValue = computed(() => {
  if (!props.field.dependsOn) return null
  return props.allFilters[props.field.dependsOn]
})

// Computed URL with {morphType} placeholder replacement
const computedOptionsUrl = computed(() => {
  const template = props.field.endpointTemplate

  // If no morphType value and field is not optional, return empty URL to disable select
  if (!morphTypeValue.value && !props.field.optional) {
    return ''
  }

  // If no value but optional, we could return a default endpoint
  // For now, we still need the morphType to construct a valid URL
  if (!morphTypeValue.value && props.field.optional) {
    return ''
  }

  // Replace {morphType} placeholder with the actual type value
  const url = template.replace('{morphType}', String(morphTypeValue.value))

  // If there are additional filters to send, append them as query params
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
      const separator = url.includes('?') ? '&' : '?'
      return `${url}${separator}${queryString}`
    }
  }

  return url
})

// Check if select is disabled due to missing morphType dependency
const isDisabledByDependency = computed(() => {
  if (!props.field.dependsOn) return false
  return !morphTypeValue.value && !props.field.optional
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
      :search-hint="field.searchHint"
      :class="[compact ? 'h-8 text-xs' : '', field.class]"
    />
  </div>
</template>
