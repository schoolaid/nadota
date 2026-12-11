<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { Badge } from '@/modules/nadota/ui/badge'
import EmptyValue from './EmptyValue.vue'

const props = defineProps<BaseFieldProps>()
const value = useFieldValue(() => props.field, () => props.item)

const items = computed(() => {
  if (!value.value || !Array.isArray(value.value)) return []
  return value.value
})
</script>

<template>
  <Badge
    v-if="items.length"
    variant="outline"
    class="text-xs px-2 py-0 border-border/30 bg-secondary/20 font-mono tabular-nums"
  >
    {{ items.length }}
  </Badge>
  <EmptyValue v-else />
</template>
