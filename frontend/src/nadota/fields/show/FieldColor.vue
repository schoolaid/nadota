<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '@/modules/nadota'
import { useFieldValue } from '../../composables/useFieldValue'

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
    <div v-if="colorValue && isValidColor" class="inline-flex items-center gap-2">
      <div
        class="h-5 w-5 rounded border border-border/30"
        :style="{ backgroundColor: colorValue }"
      />
      <span class="font-mono text-xs text-foreground">{{ colorValue }}</span>
    </div>
    <span v-else class="text-muted-foreground/50 text-xs">—</span>
  </div>
</template>
