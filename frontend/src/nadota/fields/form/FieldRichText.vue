<script setup lang="ts">
import { computed, useAttrs } from 'vue'
import { useVModel } from '@vueuse/core'
import { RichTextEditor } from '@/modules/nadota/ui/rich-text-editor'
import type { FieldConfig } from '../../types/FieldConfig'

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

const value = useVModel(props, 'modelValue', emit, {
  passive: true,
  defaultValue: props.field.value as string ?? ''
})

// El editor no acepta null: vacío como ''
const editorValue = computed({
  get: () => value.value ?? '',
  set: (val: string) => { value.value = val },
})

const placeholderText = computed(() => {
  return props.placeholder
    || props.field.componentProps?.editorPlaceholder
    || props.field.placeholder
    || ''
})

// RichText-2: la etiqueta del form nombra al editor (FormLabel lleva `id="<id del control>-label"`)
const attrs = useAttrs()
const labelledBy = computed(() => (typeof attrs.id === 'string' ? `${attrs.id}-label` : undefined))

const isDisabled = computed(() => {
  return props.disabled || props.field.disabled || props.field.readonly
})

const minHeight = computed(() => {
  const height = props.field.componentProps?.minHeight
  if (height) {
    return typeof height === 'number' ? `${height}px` : height
  }
  return '200px'
})

/** `RichText::allowedTags()` del backend: la barra solo ofrece lo que se conserva al guardar. */
const allowedTags = computed<string[] | null>(() => {
  const tags = props.field.componentProps?.allowedTags
  return Array.isArray(tags) && tags.length > 0 ? tags.map(String) : null
})
</script>

<template>
  <RichTextEditor
    v-model="editorValue"
    :placeholder="placeholderText"
    :disabled="isDisabled"
    :min-height="minHeight"
    :allowed-tags="allowedTags"
    :labelled-by="labelledBy"
  />
</template>
