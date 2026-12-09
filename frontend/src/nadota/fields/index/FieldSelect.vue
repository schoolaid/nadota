<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { Badge } from '@/modules/nadota/ui/badge'
import EmptyValue from './EmptyValue.vue'

const props = defineProps<BaseFieldProps>()

const { t, te } = useI18n()

const value = useFieldValue(() => props.field, () => props.item)

const options = computed(() => {
  if (props.field.options && props.field.options.length > 0) {
    return props.field.options
  }
  const componentOptions = (props.field.componentProps as Record<string, unknown>)?.options
  if (Array.isArray(componentOptions) && componentOptions.length > 0) {
    return componentOptions as Array<{ value: unknown; label: string; color?: string }>
  }
  return []
})

const shouldTranslateLabels = computed(() => {
  return (props.field.componentProps as Record<string, unknown>)?.translateLabels === true
})

const getOptionLabel = (label: string) => {
  if (!shouldTranslateLabels.value) return label
  return te(label) ? t(label) : label
}

/**
 * Obtener la opción seleccionada con su color si existe
 */
const selectedOption = computed(() => {
  if (value.value === null || value.value === undefined || value.value === '') {
    return null
  }

  const val = value.value

  // Si el value viene con label resuelto
  if (typeof val === 'object' && val !== null && 'label' in val) {
    return val as { value: unknown; label: string; color?: string }
  }

  const rawValue = typeof val === 'object' && val !== null && 'value' in val
    ? (val as { value: unknown }).value
    : val

  if (options.value.length > 0) {
    return options.value.find((opt) => opt.value == rawValue) || null
  }

  return null
})

const displayValue = computed(() => {
  if (value.value === null || value.value === undefined || value.value === '') {
    return null
  }

  if (selectedOption.value) {
    return getOptionLabel(selectedOption.value.label)
  }

  const val = value.value
  const rawValue = typeof val === 'object' && val !== null && 'value' in val
    ? (val as { value: unknown }).value
    : val

  return String(rawValue)
})

/**
 * Color de la opción si existe
 */
const optionColor = computed(() => {
  return selectedOption.value?.color || null
})
</script>

<template>
  <div v-if="displayValue" class="flex items-start">
    <Badge
      variant="outline"
      class="text-xs font-medium rounded-md px-2 py-0.5 border-border/30 bg-secondary/20 line-clamp-2"
      :style="optionColor ? { backgroundColor: `${optionColor}12`, borderColor: `${optionColor}35`, color: optionColor } : {}"
    >
      {{ displayValue }}
    </Badge>
  </div>
  <EmptyValue v-else />
</template>
