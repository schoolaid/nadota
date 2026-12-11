<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '@/modules/nadota'
import { useFieldValue } from '@/modules/nadota'

const props = defineProps<BaseFieldProps>()

const value = useFieldValue(() => props.field, () => props.item)

const displayValue = computed(() => {
  const options = props.field.options || []

  const option = options.find(opt => opt.value === value.value)
  return option?.label || value.value || '--'
})
</script>

<template>
  <span v-if="displayValue !== '--'" class="text-sm text-foreground">{{ displayValue }}</span>
  <span v-else class="text-muted-foreground/50">—</span>
</template>
