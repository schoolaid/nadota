<script setup lang="ts">
import { computed } from 'vue'
import { Switch } from '@/modules/nadota/ui/switch'
import type { FieldConfig } from '../../types/FieldConfig'

interface Props {
  field: FieldConfig
  modelValue?: boolean | string | number | null
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: undefined,
  disabled: false
})

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  blur: []
  focus: []
}>()

/**
 * Convierte cualquier valor a boolean
 */
function toBoolean(val: unknown): boolean {
  if (val === true || val === 1 || val === '1' || val === 'true') return true
  if (val === false || val === 0 || val === '0' || val === 'false') return false
  return Boolean(val)
}

/**
 * Valor actual del boolean/switch
 * Prioriza modelValue (del formulario) sobre field.value (valor inicial de config)
 */
const checked = computed(() => {
  // Si modelValue está definido (incluyendo false), usarlo
  if (props.modelValue !== undefined) {
    return toBoolean(props.modelValue)
  }
  // Fallback al valor de la configuración del campo
  if (props.field.value !== undefined && props.field.value !== null) {
    return toBoolean(props.field.value)
  }
  return false
})

const isDisabled = computed(() => {
  return props.disabled || props.field.disabled || props.field.readonly
})

/**
 * Handler para cambios del switch
 */
function handleChange(val: boolean) {
  emit('update:modelValue', Boolean(val))
}
</script>

<template>
  <Switch
    :id="field.id"
    :model-value="checked"
    :disabled="isDisabled"
    @update:model-value="handleChange"
  />
</template>
