<script setup lang="ts">
import { computed, ref } from 'vue'
import { useVModel } from '@vueuse/core'
import { useI18n } from 'vue-i18n'
import { Textarea } from '@/modules/nadota/ui/textarea'
import { Button } from '@/modules/nadota/ui/button'
import { Eye, Code } from 'lucide-vue-next'
import type { FieldConfig } from '../../types/FieldConfig'
import { useControlAttrs } from '../../composables/useControlAttrs'

// `id`/`aria-*` de FormControl van al <textarea>, no al div (ver useControlAttrs)
defineOptions({ inheritAttrs: false })
const { rootAttrs, controlAttrs } = useControlAttrs()
import { sanitizeHtml } from '../../utils/sanitizeHtml'
import { HTML_CONTENT_CLASS } from '../../utils/htmlPagePolicy'

interface Props {
  field: FieldConfig
  modelValue?: string | null
  placeholder?: string
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  disabled: false
})

const emit = defineEmits<{
  'update:modelValue': [value: string | null]
  blur: []
  focus: []
}>()

const { t } = useI18n()

const value = useVModel(props, 'modelValue', emit, {
  passive: true,
  defaultValue: props.field.value as string ?? ''
})

const showPreview = ref(false)

const placeholderText = computed(() => {
  return props.placeholder || props.field.placeholder || `<p>${t('nadota.enterHtmlContent')}</p>`
})

const isDisabled = computed(() => {
  return props.disabled || props.field.disabled || props.field.readonly
})

const rows = computed(() => {
  return props.field.componentProps?.rows ?? 6
})

const hasContent = computed(() => {
  return value.value && value.value.trim().length > 0
})

const sanitizedPreview = computed(() => sanitizeHtml(value.value || ''))
</script>

<template>
  <div class="space-y-2" v-bind="rootAttrs">
    <!-- Toggle buttons -->
    <div class="flex items-center gap-1">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        :class="[
          'h-7 px-2 gap-1.5 text-xs',
          !showPreview ? 'bg-muted' : ''
        ]"
        @click="showPreview = false"
      >
        <Code class="h-3.5 w-3.5" />
        {{ t('nadota.code') }}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        :class="[
          'h-7 px-2 gap-1.5 text-xs',
          showPreview ? 'bg-muted' : ''
        ]"
        @click="showPreview = true"
      >
        <Eye class="h-3.5 w-3.5" />
        {{ t('nadota.preview') }}
      </Button>
    </div>

    <!-- Code editor -->
    <Textarea
      v-if="!showPreview"
      v-bind="controlAttrs"
      v-model="value"
      :placeholder="placeholderText"
      :disabled="isDisabled"
      :required="field.required"
      :rows="rows"
      class="font-mono text-sm"
      @blur="emit('blur')"
      @focus="emit('focus')"
    />

    <!-- Preview -->
    <div
      v-else
      :class="[
        'min-h-[150px] rounded-lg border border-input/60 bg-transparent px-3 py-2 transition-all duration-200 hover:border-input',
        !hasContent ? 'flex items-center justify-center' : ''
      ]"
    >
      <div
        v-if="hasContent"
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
        v-html="sanitizedPreview"
      />
      <span v-else class="text-muted-foreground text-sm">
        {{ t('nadota.noPreviewContent') }}
      </span>
    </div>
  </div>
</template>
