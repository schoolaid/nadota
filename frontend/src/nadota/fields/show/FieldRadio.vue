<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { Badge } from '@/modules/nadota/ui/badge'

const props = defineProps<BaseFieldProps>()

const value = useFieldValue(() => props.field, () => props.item)

const displayValue = computed(() => {
  if (value.value === null || value.value === undefined || value.value === '') {
    return null
  }

  // Si hay options, buscar el label
  if (props.field.options && props.field.options.length > 0) {
    const option = props.field.options.find((opt) => opt.value === value.value)
    return option?.label || String(value.value)
  }

  return String(value.value)
})
</script>

<template>
  <div>
    <Badge v-if="displayValue" variant="outline" class="text-xs font-medium rounded-md border-border/30 bg-secondary/30">
      {{ displayValue }}
    </Badge>
    <span v-else class="text-muted-foreground/50 text-xs">—</span>
  </div>
</template>
