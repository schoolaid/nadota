<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { Clock } from 'lucide-vue-next'

const props = defineProps<BaseFieldProps>()

const value = useFieldValue(() => props.field, () => props.item)

const displayValue = computed(() => {
  if (value.value === null || value.value === undefined || value.value === '') {
    return null
  }

  const timeStr = String(value.value)

  // Si es formato HH:mm o HH:mm:ss
  if (/^\d{2}:\d{2}(:\d{2})?$/.test(timeStr)) {
    return timeStr.substring(0, 5)
  }

  // Si es un datetime, extraer la hora
  try {
    const date = new Date(timeStr)
    if (!isNaN(date.getTime())) {
      return date.toLocaleTimeString('es-ES', {
        hour: '2-digit',
        minute: '2-digit'
      })
    }
  } catch {
    // Ignore
  }

  return timeStr
})
</script>

<template>
  <div>
    <div v-if="displayValue" class="inline-flex items-center gap-1.5">
      <Clock class="h-3.5 w-3.5 text-muted-foreground" />
      <span class="text-foreground">{{ displayValue }}</span>
    </div>
    <span v-else class="text-muted-foreground/50 text-xs">—</span>
  </div>
</template>
