<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { Mail } from 'lucide-vue-next'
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
  <div v-if="displayValue" class="inline-flex items-start gap-1.5 text-sm group">
    <Mail class="h-3 w-3 text-primary/50 shrink-0 group-hover:text-primary transition-colors mt-0.5" />
    <a
      :href="`mailto:${displayValue}`"
      class="text-foreground hover:text-primary hover:underline underline-offset-2 transition-colors leading-tight line-clamp-2"
    >
      {{ displayValue }}
    </a>
  </div>
  <EmptyValue v-else />
</template>
