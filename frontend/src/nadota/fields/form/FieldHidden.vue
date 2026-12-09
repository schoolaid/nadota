<script setup lang="ts">
import { useVModel } from '@vueuse/core'
import type { FieldConfig } from '../../types/FieldConfig'

interface Props {
  field: FieldConfig
  modelValue?: string | number | null
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: null
})

const emit = defineEmits<{
  'update:modelValue': [value: string | number | null]
}>()

const value = useVModel(props, 'modelValue', emit, {
  passive: true,
  defaultValue: props.field.value as string | number ?? null
})
</script>

<template>
  <input
    type="hidden"
    :name="field.key"
    :value="value"
  />
</template>
