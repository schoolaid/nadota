<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { Badge } from '@/modules/nadota/ui/badge'
import EmptyValue from './EmptyValue.vue'

const props = defineProps<BaseFieldProps>()
const value = useFieldValue(() => props.field, () => props.item)

const count = computed(() => {
  if (!value.value) return null
  if (Array.isArray(value.value)) return value.value.length
  if (typeof value.value === 'object' && 'total' in (value.value as object)) {
    return Number((value.value as Record<string, unknown>).total)
  }
  return null
})
</script>

<template>
  <Badge
    v-if="count !== null"
    variant="outline"
    class="text-xs px-2 py-0 border-border/30 bg-secondary/20 font-mono tabular-nums"
  >
    {{ count }}
  </Badge>
  <EmptyValue v-else />
</template>
