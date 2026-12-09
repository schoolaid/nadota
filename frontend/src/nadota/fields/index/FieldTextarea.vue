<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'

const props = defineProps<BaseFieldProps>()

const value = useFieldValue(() => props.field, () => props.item)

const displayValue = computed(() => {
  if (value.value === null || value.value === undefined || value.value === '') {
    return '--'
  }

  return String(value.value)
})
</script>

<template>
  <div class="text-sm">
    <p v-if="displayValue !== '--'" class="text-foreground leading-tight line-clamp-2">{{ displayValue }}</p>
    <span v-else class="text-muted-foreground/50">—</span>
  </div>
</template>
