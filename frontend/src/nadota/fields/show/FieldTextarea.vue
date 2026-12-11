<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'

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
  <!-- Texto, no un <textarea> deshabilitado: aquel medía `rows` filas aunque el valor fuera una
       palabra. Respeta los saltos de línea y, si es muy largo, scrollea dentro. -->
  <div class="w-full min-w-0">
    <p
      v-if="displayValue"
      class="max-h-64 overflow-auto whitespace-pre-line break-words text-sm text-foreground leading-relaxed"
    >{{ displayValue }}</p>
    <span v-else class="text-muted-foreground/50 text-xs">—</span>
  </div>
</template>
