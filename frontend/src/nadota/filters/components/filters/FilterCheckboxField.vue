<script setup lang="ts">
import { computed } from 'vue'
import { Checkbox } from '@/modules/nadota/ui/checkbox'
import { Label } from '@/modules/nadota/ui/label'
import type { CheckboxFilterFieldConfig } from '../../types'
import { useFilterLabel } from '../../composables/useFilterLabel'

interface Props {
  field: CheckboxFilterFieldConfig
  modelValue?: boolean
  compact?: boolean
  showLabel?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  compact: false,
  showLabel: true
})

const emit = defineEmits<{
  'update:modelValue': [value: boolean | undefined]
}>()

const translatedLabel = useFilterLabel(() => props.field.label)

const internalValue = computed({
  get: () => props.modelValue ?? false,
  set: (value: boolean) => {
    emit('update:modelValue', value || undefined)
  }
})

// Priorizar field.showLabel sobre el prop showLabel
const shouldShowLabel = computed(() => {
  if (props.field.showLabel !== undefined) {
    return props.field.showLabel
  }
  return props.showLabel
})
</script>

<template>
  <div class="flex items-center space-x-2">
    <Checkbox
      :id="field.key"
      :model-value="internalValue"
      @update:model-value="internalValue = Boolean($event)"
      :disabled="field.disabled"
    />
    <Label
      v-if="shouldShowLabel"
      :for="field.key"
      class="text-xs font-normal cursor-pointer"
    >
      {{ translatedLabel }}
      <span v-if="field.required" class="text-destructive">*</span>
    </Label>
  </div>
</template>

