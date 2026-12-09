<script setup lang="ts">
import { computed } from 'vue'
import { Checkbox } from '@/modules/nadota/ui/checkbox'
import type { FieldConfig } from '../../types/FieldConfig'

interface Props {
  field: FieldConfig
  modelValue?: unknown
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: undefined,
  disabled: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: unknown]
  blur: []
  focus: []
}>()

const componentProps = computed(
  () => props.field.componentProps as Record<string, unknown> | undefined,
)
// trueValue/falseValue come from the API field props (e.g. { trueValue: 1, falseValue: 0 })
const trueValue = computed(() => componentProps.value?.trueValue ?? true)
const falseValue = computed(() => componentProps.value?.falseValue ?? false)

// El valor entrante puede llegar como el trueValue del API (1), boolean (true) o
// string ("1"/"true") según la fuente (valor inicial del API, coerción del schema
// Zod, cache, etc.). reka-ui marca el checkbox solo si modelValue es deep-equal a
// trueValue, así que comparamos de forma tolerante en lugar de exigir igualdad de tipo.
const isChecked = computed(() => {
  const v = props.modelValue
  if (v === trueValue.value) return true
  if (v === falseValue.value) return false
  return v === true || v === 1 || v === '1' || v === 'true'
})

// Alimentamos a reka-ui un valor que SIEMPRE coincide (deep-equal) con
// trueValue/falseValue, para que el estado "checked" se calcule bien sin importar
// el tipo del valor entrante.
const normalizedModelValue = computed(() =>
  isChecked.value ? trueValue.value : falseValue.value,
)

const isDisabled = computed(
  () => props.disabled || props.field.disabled || props.field.readonly,
)
</script>

<template>
  <Checkbox
    class="ml-2 dark:bg-input/60 dark:border-muted-foreground/40 dark:data-[state=checked]:bg-primary dark:data-[state=checked]:border-primary"
    :id="field.id"
    :model-value="normalizedModelValue"
    :true-value="trueValue"
    :false-value="falseValue"
    :disabled="isDisabled"
    @update:model-value="emit('update:modelValue', $event)"
    @focus="emit('focus')"
    @blur="emit('blur')"
  />
</template>
