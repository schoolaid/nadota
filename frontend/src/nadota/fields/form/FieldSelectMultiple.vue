<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Checkbox } from '@/modules/nadota/ui/checkbox'
import { Label } from '@/modules/nadota/ui/label'
import type { FieldConfig } from '../../types/FieldConfig'

interface Props {
  field: FieldConfig
  modelValue?: Array<string | number> | null
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => [],
  disabled: false
})

const emit = defineEmits<{
  'update:modelValue': [value: Array<string | number>]
  blur: []
  focus: []
}>()

const { t, te } = useI18n()

const selectedValues = computed({
  get: () => {
    const val = props.modelValue ?? props.field.value
    return Array.isArray(val) ? val : []
  },
  set: (value) => emit('update:modelValue', value)
})

const fieldOptions = computed(() => {
  return props.field.options || props.field.componentProps?.options || []
})

const isDisabled = computed(() => {
  return props.disabled || props.field.disabled || props.field.readonly
})

const getOptionLabel = (label: string) => {
  return te(label) ? t(label) : label
}

const isChecked = (optionValue: string | number) => {
  return selectedValues.value.includes(optionValue)
}

const toggleOption = (optionValue: string | number) => {
  const current = [...selectedValues.value]
  const index = current.indexOf(optionValue)

  if (index > -1) {
    current.splice(index, 1)
  } else {
    current.push(optionValue)
  }

  selectedValues.value = current
}
</script>

<template>
  <div class="space-y-2 border border-input/60 rounded-lg p-3 max-h-60 overflow-y-auto transition-all duration-200 hover:border-input dark:border-border dark:bg-muted/30 dark:hover:bg-muted/40">
    <div
      v-for="option in fieldOptions"
      :key="option.value"
      class="flex items-center space-x-2"
    >
      <Checkbox
        :id="`${field.id}-${option.value}`"
        :model-value="isChecked(option.value)"
        :disabled="isDisabled || option.disabled"
        @update:model-value="toggleOption(option.value)"
      />
      <Label
        :for="`${field.id}-${option.value}`"
        class="font-normal cursor-pointer"
      >
        {{ getOptionLabel(option.label) }}
      </Label>
    </div>
    <div v-if="fieldOptions.length === 0" class="text-sm text-muted-foreground py-2 text-center">
      {{ t('nadota.noOptionsAvailable') }}
    </div>
  </div>
</template>
