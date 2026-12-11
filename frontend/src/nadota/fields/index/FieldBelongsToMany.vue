<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { Badge } from '@/modules/nadota/ui/badge'
import EmptyValue from './EmptyValue.vue'

const MAX_VISIBLE = 2

const props = defineProps<BaseFieldProps>()
const value = useFieldValue(() => props.field, () => props.item)

const items = computed(() => {
  if (!value.value || !Array.isArray(value.value)) return []
  return value.value as Array<Record<string, unknown>>
})

const getLabel = (item: Record<string, unknown>) =>
  String(item.label ?? item.name ?? item.title ?? item.id ?? '?')

const visible = computed(() => items.value.slice(0, MAX_VISIBLE))
const remaining = computed(() => items.value.length - MAX_VISIBLE)
</script>

<template>
  <div v-if="items.length" class="flex items-center gap-1 flex-wrap">
    <Badge
      v-for="item in visible"
      :key="String(item.id ?? item.value)"
      variant="outline"
      class="text-xs px-1.5 py-0 border-border/30 bg-secondary/20 max-w-[100px] truncate"
    >
      {{ getLabel(item) }}
    </Badge>
    <span v-if="remaining > 0" class="text-xs text-muted-foreground">+{{ remaining }}</span>
  </div>
  <EmptyValue v-else />
</template>
