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

// Obtener options desde field.options o field.componentProps.options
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
 * Obtener la opción seleccionada
 */
const selectedOption = computed(() => {
  if (value.value === null || value.value === undefined || value.value === '') {
    return null
  }
  if (options.value.length > 0) {
    return options.value.find((opt) => opt.value == value.value) || null
  }
  return null
})

const displayValue = computed(() => {
  if (value.value === null || value.value === undefined || value.value === '') {
    return null
  }

  // Si hay options, buscar el label (comparar con == para manejar tipos diferentes)
  if (selectedOption.value) {
    return getOptionLabel(selectedOption.value.label)
  }

  return String(value.value)
})

/**
 * Color personalizado de la opción (si existe)
 */
const optionColor = computed(() => {
  return selectedOption.value?.color || null
})
</script>

<template>
  <div class="max-w-full">
    <Badge
      v-if="displayValue"
      variant="outline"
      class="text-xs font-medium rounded-md border-border/30 bg-secondary/30 max-w-full whitespace-normal"
      :style="optionColor ? { backgroundColor: `${optionColor}15`, borderColor: `${optionColor}40`, color: optionColor } : {}"
    >
      <span class="break-words">{{ displayValue }}</span>
    </Badge>
    <EmptyValue v-else />
  </div>
</template>
