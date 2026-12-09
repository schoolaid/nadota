<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { CheckCircle2, XCircle } from 'lucide-vue-next'

const props = defineProps<BaseFieldProps>()

const value = useFieldValue(() => props.field, () => props.item)

const booleanValue = computed(() => {
  if (value.value === null || value.value === undefined || value.value === '') {
    return null
  }

  return Boolean(value.value)
})
</script>

<template>
  <div class="flex items-center">
    <CheckCircle2
      v-if="booleanValue"
      class="h-4.5 w-4.5 text-chart-2"
    />
    <XCircle
      v-else-if="booleanValue === false"
      class="h-4.5 w-4.5 text-destructive"
    />
    <span v-else class="text-muted-foreground/50 text-xs">—</span>
  </div>
</template>
