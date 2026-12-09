<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { Badge } from '@/modules/nadota/ui/badge'

const props = defineProps<BaseFieldProps>()

const value = useFieldValue(() => props.field, () => props.item)

const items = computed(() => {
  if (!value.value || !Array.isArray(value.value)) {
    return []
  }

  return value.value.map((item) => {
    if (typeof item === 'object' && item !== null) {
      return item.label || item.name || item.title || JSON.stringify(item)
    }
    return String(item)
  })
})
</script>

<template>
  <div>
    <div v-if="items.length > 0" class="flex flex-wrap gap-1.5">
      <Badge
        v-for="(item, index) in items"
        :key="index"
        variant="outline"
        class="px-2.5 py-1 text-xs font-medium rounded-md border-border/30 bg-secondary/30"
      >
        {{ item }}
      </Badge>
    </div>
    <span v-else class="text-muted-foreground/50 text-xs">—</span>
  </div>
</template>
