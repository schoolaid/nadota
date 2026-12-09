<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '@/modules/nadota'
import { useFieldValue } from '../../composables/useFieldValue'
import { sanitizeHtml } from '../../utils/sanitizeHtml'
import { HTML_CONTENT_CLASS } from '../../utils/htmlPagePolicy'

const props = defineProps<BaseFieldProps>()

const value = useFieldValue(() => props.field, () => props.item)

/**
 * Valor HTML como string
 */
const htmlContent = computed(() => {
  if (!value.value) return null
  return String(value.value)
})

/**
 * Si hay contenido HTML
 */
const hasContent = computed(() => {
  return htmlContent.value && htmlContent.value.trim().length > 0
})

/**
 * HTML listo para renderizar con v-html
 */
const sanitizedHtml = computed(() => htmlContent.value ? sanitizeHtml(htmlContent.value) : null)
</script>

<template>
  <div v-if="hasContent" class="w-full">
    <div
      :class="HTML_CONTENT_CLASS"
      class="prose prose-sm dark:prose-invert max-w-none
             prose-p:my-2 prose-p:leading-relaxed
             prose-headings:mt-4 prose-headings:mb-2
             prose-ul:my-2 prose-ol:my-2
             prose-li:my-0.5
             prose-a:text-primary prose-a:no-underline hover:prose-a:underline
             prose-img:rounded-md prose-img:my-3
             prose-blockquote:border-l-primary prose-blockquote:bg-muted/30 prose-blockquote:py-1 prose-blockquote:px-4 prose-blockquote:rounded-r
             prose-code:bg-muted prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-code:text-sm
             prose-pre:bg-muted prose-pre:rounded-md"
      v-html="sanitizedHtml"
    />
  </div>
  <span v-else class="text-muted-foreground/50 text-xs">—</span>
</template>
