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
  <div class="max-w-full">
    <a
      v-if="displayValue"
      :href="`mailto:${displayValue}`"
      class="inline-flex items-start gap-1.5 text-foreground hover:text-primary transition-colors group max-w-full"
    >
      <Mail class="h-3.5 w-3.5 text-primary/70 group-hover:text-primary flex-shrink-0 mt-0.5" />
      <span class="group-hover:underline underline-offset-2 break-all">{{ displayValue }}</span>
    </a>
    <EmptyValue v-else />
  </div>
</template>
