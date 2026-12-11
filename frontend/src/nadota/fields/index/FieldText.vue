<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import EmptyValue from './EmptyValue.vue'

const props = defineProps<BaseFieldProps>()

const value = useFieldValue(() => props.field, () => props.item)

const displayValue = computed(() => {
  if (value.value === null || value.value === undefined || value.value === '') {
    return null
  }
  return String(value.value)
})
</script>

<template>
  <div class="text-sm text-foreground">
    <p v-if="displayValue" class="leading-tight line-clamp-2">{{ displayValue }}</p>
    <EmptyValue v-else />
  </div>
</template>
