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

// El backend puede devolver los valores guardados como texto ("3") y las opciones como número.
const indexOfValue = (optionValue: string | number) =>
  selectedValues.value.findIndex((value) => String(value) === String(optionValue))

const isChecked = (optionValue: string | number) => indexOfValue(optionValue) > -1

// `->max()` / `->limit()` del backend: al llegar al tope, las opciones sin marcar se deshabilitan.
const maxSelections = computed(() => {
  const max = props.field.componentProps?.maxSelections
  return typeof max === 'number' && max > 0 ? max : null
})

const isAtMax = (optionValue: string | number) =>
  maxSelections.value !== null && selectedValues.value.length >= maxSelections.value && !isChecked(optionValue)

const isOptionDisabled = (option: { value: string | number; disabled?: boolean }) =>
  isDisabled.value || !!option.disabled || isAtMax(option.value)

const toggleOption = (optionValue: string | number) => {
  const current = [...selectedValues.value]
  const index = indexOfValue(optionValue)

  if (index > -1) {
    current.splice(index, 1)
  } else {
    current.push(optionValue)
  }

  selectedValues.value = current
}

// `->inline()` del backend pone las opciones en fila; `layout` queda para quien lo mande explícito.
const layout = computed(() => {
  return props.field.componentProps?.layout || (props.field.componentProps?.inline ? 'horizontal' : 'vertical')
})

const variant = computed(() => {
  return props.field.componentProps?.variant || 'default'
})

const columns = computed(() => {
  return props.field.componentProps?.columns || 1
})

const gridClass = computed(() => {
  if (layout.value === 'horizontal') return 'flex flex-wrap gap-4'
  if (columns.value === 2) return 'grid grid-cols-1 sm:grid-cols-2 gap-2'
  if (columns.value === 3) return 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2'
  if (columns.value === 4) return 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2'
  return 'flex flex-col gap-2'
})
</script>

<template>
  <div :class="gridClass">
    <div
      v-for="option in fieldOptions"
      :key="option.value"
      :class="[
        'group flex items-center gap-3 transition-colors',
        variant === 'card' && 'rounded-lg border border-border/50 px-4 py-3 hover:bg-muted/40 hover:border-border cursor-pointer dark:border-border dark:bg-input/30 dark:hover:bg-muted/60',
        variant === 'card' && isChecked(option.value) && 'border-primary/60 bg-primary/5 dark:border-primary dark:bg-primary/15'
      ]"
      @click="!isOptionDisabled(option) && toggleOption(option.value)"
    >
      <Checkbox
        :id="`${field.id}-${option.value}`"
        :model-value="isChecked(option.value)"
        :disabled="isOptionDisabled(option)"
        class="shrink-0 pointer-events-none dark:bg-input/60 dark:border-muted-foreground/40 dark:data-[state=checked]:bg-primary dark:data-[state=checked]:border-primary"
      />
      <Label
        :for="`${field.id}-${option.value}`"
        :class="[
          'font-normal cursor-pointer flex-1 transition-colors pointer-events-none',
          isOptionDisabled(option) && 'text-muted-foreground cursor-not-allowed'
        ]"
      >
        <span class="block text-sm">{{ getOptionLabel(option.label) }}</span>
        <span
          v-if="option.description"
          class="block text-xs text-muted-foreground mt-0.5"
        >
          {{ getOptionLabel(option.description) }}
        </span>
      </Label>
    </div>
  </div>
</template>
