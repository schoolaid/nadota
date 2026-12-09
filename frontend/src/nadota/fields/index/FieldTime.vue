<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import EmptyValue from './EmptyValue.vue'

const props = defineProps<BaseFieldProps>()
const value = useFieldValue(() => props.field, () => props.item)

const displayValue = computed(() => {
  if (value.value === null || value.value === undefined || value.value === '') return null
  const timeStr = String(value.value)
  if (/^\d{2}:\d{2}(:\d{2})?$/.test(timeStr)) return timeStr.substring(0, 5)
  try {
    const date = new Date(timeStr)
    if (!isNaN(date.getTime())) {
      return date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
    }
  } catch { /* ignore */ }
  return timeStr
})
</script>

<template>
  <span v-if="displayValue" class="font-mono text-sm text-foreground tabular-nums">{{ displayValue }}</span>
  <EmptyValue v-else />
</template>
