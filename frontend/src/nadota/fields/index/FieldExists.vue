<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '@/modules/nadota'
import { useFieldValue } from '@/modules/nadota'
import { CheckCircle2, XCircle } from 'lucide-vue-next'

const props = defineProps<BaseFieldProps>()

const value = useFieldValue(() => props.field, () => props.item)

const booleanValue = computed(() => {
  if (value.value === null || value.value === undefined) {
    return false
  }

  return Boolean(value.value)
})
</script>

<template>
  <div class="flex items-center justify-center">
    <CheckCircle2
      v-if="booleanValue"
      class="h-4 w-4 text-chart-2"
    />
    <XCircle
      v-else
      class="h-4 w-4 text-muted-foreground/40"
    />
  </div>
</template>
