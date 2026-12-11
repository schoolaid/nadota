<script setup lang="ts">
import { computed } from 'vue'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/modules/nadota/ui/select'
import { Label } from '@/modules/nadota/ui/label'
import { X } from 'lucide-vue-next'
import type { SelectFilterFieldConfig } from '../../types'
import { useFilterLabel, useFilterOptions } from '../../composables/useFilterLabel'

interface Props {
  field: SelectFilterFieldConfig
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
const translatedOptions = useFilterOptions(() => props.field.options)

const internalValue = computed({
  get: () => props.modelValue !== undefined ? String(props.modelValue) : undefined,
  set: (value: string | undefined) => {
    if (!value) {
      emit('update:modelValue', undefined)
      return
    }

    // Intentar convertir a número si el valor original era número
    const option = props.field.options.find(opt => String(opt.value) === value)
    if (option) {
      emit('update:modelValue', option.value)
    } else {
      emit('update:modelValue', value)
    }
  }
})

const clearValue = () => {
  emit('update:modelValue', undefined)
}

/**
 * Opciones válidas (reka-ui no permite valores vacíos, null o undefined)
 */
const validOptions = computed(() => {
  return translatedOptions.value.filter(opt => opt.value !== null && opt.value !== undefined && opt.value !== '')
})

/**
 * Check if select is disabled due to dependency
 */
const isDisabledByDependency = computed(() => {
  if (!props.field.dependsOn) return false
  const dependentValue = props.allFilters[props.field.dependsOn]
  return dependentValue === null || dependentValue === undefined || dependentValue === ''
})
</script>

<template>
  <div class="space-y-2 relative">
    <Label
      v-if="showLabel"
      :for="field.key"
      class="text-xs"
    >
      {{ translatedLabel }}
      <span v-if="field.required" class="text-destructive">*</span>
    </Label>

    <div class="flex items-center gap-1">
      <Select
        :model-value="internalValue"
        @update:model-value="internalValue = $event"
        :disabled="field.disabled || isDisabledByDependency"
      >
        <SelectTrigger
          :class="[
            compact ? 'h-8 text-xs' : 'h-8',
          ]"
        >
          <SelectValue :placeholder="field.placeholder || $t('nadota.select')" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem
            v-for="option in validOptions"
            :key="option.value"
            :value="String(option.value)"
            :disabled="option.disabled"
          >
            {{ option.label }}
          </SelectItem>
        </SelectContent>
      </Select>
      <button
        v-if="field.clearable && internalValue"
        type="button"
        @click="clearValue"
        class="shrink-0 h-8 w-8 inline-flex items-center justify-center rounded-xl border border-input/60 hover:bg-accent hover:text-accent-foreground text-muted-foreground transition-colors"
        :title="$t('nadota.common.clear')"
      >
        <X class="h-3.5 w-3.5" />
      </button>
    </div>
  </div>
</template>

