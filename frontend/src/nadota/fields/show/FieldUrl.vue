<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { ExternalLink } from 'lucide-vue-next'
import EmptyValue from './EmptyValue.vue'
import { linkHref } from '../linkHref'

const props = defineProps<BaseFieldProps>()

const value = useFieldValue(() => props.field, () => props.item)

const displayValue = computed(() => {
  if (value.value === null || value.value === undefined || value.value === '') {
    return null
  }

  return String(value.value)
})

// Solo es enlace si el esquema es seguro (un `javascript:` correría al hacer click): ver linkHref
const href = computed(() => (displayValue.value ? linkHref(displayValue.value) : null))

const displayUrl = computed(() => {
  if (!displayValue.value) return null

  try {
    const url = new URL(displayValue.value)
    return url.hostname + (url.pathname !== '/' ? url.pathname : '')
  } catch {
    return displayValue.value
  }
})
</script>

<template>
  <div class="max-w-full">
    <span v-if="displayValue && !href" class="break-all text-foreground">{{ displayValue }}</span>
    <a
      v-else-if="displayValue"
      :href="href ?? undefined"
      target="_blank"
      rel="noopener noreferrer"
      class="inline-flex items-start gap-1.5 text-foreground hover:text-primary transition-colors group max-w-full"
    >
      <ExternalLink class="h-3.5 w-3.5 text-primary/70 group-hover:text-primary flex-shrink-0 mt-0.5" />
      <span class="group-hover:underline underline-offset-2 break-all">{{ displayUrl }}</span>
    </a>
    <EmptyValue v-else />
  </div>
</template>
