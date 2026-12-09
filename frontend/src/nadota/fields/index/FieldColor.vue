<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import EmptyValue from './EmptyValue.vue'

const props = defineProps<BaseFieldProps>()

const value = useFieldValue(() => props.field, () => props.item)

/**
 * Valor del color como string hex
 */
const colorValue = computed(() => {
  if (!value.value) return null
  return String(value.value)
})

/**
 * Verifica si es un color válido
 */
const isValidColor = computed(() => {
  if (!colorValue.value) return false
  return /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(colorValue.value)
})
</script>

<template>
  <div>
    <div v-if="colorValue && isValidColor" class="inline-flex items-center gap-1.5">
      <div
        class="h-4 w-4 rounded border border-border/30 shrink-0"
        :style="{ backgroundColor: colorValue }"
      />
      <span class="font-mono text-xs text-muted-foreground">{{ colorValue }}</span>
    </div>
    <EmptyValue v-else />
  </div>
</template>
