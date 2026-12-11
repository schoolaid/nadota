<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { Badge } from '@/modules/nadota/ui/badge'
import EmptyValue from './EmptyValue.vue'

const props = defineProps<BaseFieldProps>()
const value = useFieldValue(() => props.field, () => props.item)

const count = computed(() => {
  if (!value.value || typeof value.value !== 'object' || Array.isArray(value.value)) return 0
  return Object.keys(value.value as object).length
})
</script>

<template>
  <Badge
    v-if="count > 0"
    variant="outline"
    class="text-xs px-2 py-0 border-border/30 bg-secondary/20 font-mono tabular-nums"
  >
    {{ count }} {{ count === 1 ? 'key' : 'keys' }}
  </Badge>
  <EmptyValue v-else />
</template>
