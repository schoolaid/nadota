<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import EmptyValue from './EmptyValue.vue'

const props = defineProps<BaseFieldProps>()

const value = useFieldValue(() => props.field, () => props.item)

const displayValue = computed(() => {
  if (value.value === null || value.value === undefined) {
    return null
  }
  // Solo espacios cuenta como vacío: si no, la ficha queda con un hueco bajo la etiqueta.
  if (String(value.value).trim() === '') return null

  return String(value.value)
})
</script>

<template>
  <div class="max-w-full">
    <p v-if="displayValue" class="text-foreground break-words">{{ displayValue }}</p>
    <EmptyValue v-else />
  </div>
</template>
