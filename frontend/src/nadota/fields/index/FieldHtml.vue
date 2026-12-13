<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '@/modules/nadota'
import { useFieldValue } from '../../composables/useFieldValue'
import { sanitizeHtml } from '../../utils/sanitizeHtml'
import { HTML_CONTENT_CLASS } from '../../utils/htmlPagePolicy'
import { htmlToPlainText } from '../../utils/htmlToPlainText'
import {
  Popover,
  PopoverContent,
  PopoverTrigger
} from '@/modules/nadota/ui/popover'
import { FileText } from 'lucide-vue-next'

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
 * Texto plano para preview (sin tags HTML)
 */
const plainText = computed(() => {
  if (!htmlContent.value) return null
  return htmlToPlainText(htmlContent.value)
})

/**
 * Preview truncado para mostrar en la celda
 */
const truncatedPreview = computed(() => {
  if (!plainText.value) return null
  const maxLength = 50
  if (plainText.value.length <= maxLength) {
    return plainText.value
  }
  return plainText.value.substring(0, maxLength) + '...'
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
  <div v-if="hasContent" class="flex items-center">
    <Popover>
      <PopoverTrigger as-child>
        <button
          type="button"
          class="flex items-center gap-1.5 text-left hover:bg-primary/5 rounded-sm px-1.5 py-0.5 transition-colors max-w-[180px]"
        >
          <FileText class="h-3.5 w-3.5 text-primary/60 flex-shrink-0" />
          <span class="text-xs text-foreground truncate">
            {{ truncatedPreview }}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        class="w-[380px] max-h-[280px] overflow-y-auto p-4 border-border/30"
        align="start"
      >
        <div
          :class="HTML_CONTENT_CLASS"
          class="prose prose-sm dark:prose-invert max-w-none"
          v-html="sanitizedHtml"
        />
      </PopoverContent>
    </Popover>
  </div>
  <span v-else class="text-muted-foreground/50">—</span>
</template>
