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

/**
 * URL corta para mostrar (solo dominio + path)
 */
const shortUrl = computed(() => {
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
  <div v-if="displayValue" class="inline-flex items-start gap-1 text-sm group">
    <span v-if="!href" class="leading-tight line-clamp-2 break-all text-foreground">{{ displayValue }}</span>
    <a
      v-else
      :href="href"
      target="_blank"
      rel="noopener noreferrer"
      class="flex items-start gap-1 text-primary/80 hover:text-primary transition-colors"
      :title="displayValue"
      @click.stop
    >
      <p class="leading-tight line-clamp-2 group-hover:underline underline-offset-2">{{ shortUrl }}</p>
      <ExternalLink class="h-3 w-3 shrink-0 opacity-60 group-hover:opacity-100 mt-0.5" />
    </a>
  </div>
  <EmptyValue v-else />
</template>
