<script setup lang="ts">
import { watch, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useVModel } from '@vueuse/core'
import { Textarea } from '@/modules/nadota/ui/textarea'
import type { FieldConfig } from '../../types/FieldConfig'
import { useControlAttrs } from '../../composables/useControlAttrs'

// `id`/`aria-*` de FormControl van al <textarea>, no al div (ver useControlAttrs)
defineOptions({ inheritAttrs: false })
const { rootAttrs, controlAttrs } = useControlAttrs()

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
  'update:modelValue': [value: string]
  blur: []
  focus: []
}>()

const { t } = useI18n()

const modelValue = useVModel(props, 'modelValue', emit, {
  passive: true,
  defaultValue: ''
})

const prettyPrint = computed(() => props.field.componentProps?.prettyPrint ?? true)
const indentSize = computed(() => Number(props.field.componentProps?.indentSize) || 2)
const editable = computed(() => {
  if (props.disabled || props.field.disabled || props.field.readonly) return false
  return props.field.componentProps?.editable ?? true
})

// Vacío vale (es null). Cualquier otro texto tiene que ser JSON: el backend responde 422 si no, y
// el schema del form (useCreateSchema) frena el envío con el mensaje debajo del campo.
const isValidJson = computed(() => {
  const text = modelValue.value
  if (!text || text.trim() === '') return true
  try {
    JSON.parse(text)
    return true
  } catch {
    return false
  }
})

function toText(value: unknown, indent: number): string {
  // El backend manda el valor ya decodificado. Un string que no es JSON es un string JSON
  // decodificado ("hola" → hola): se vuelve a encodar para que el envío sin tocar sea el mismo valor.
  if (typeof value === 'string') {
    try {
      JSON.parse(value)
      return value
    } catch {
      return JSON.stringify(value)
    }
  }
  return JSON.stringify(value, null, indent)
}

// Solo semilla el valor inicial desde field.value (que puede venir como objeto
// y necesita stringify). `once: true` evita que un field.value recreado luego
// del montaje pise lo que el usuario ya escribió.
watch(
  () => props.field.value,
  (newValue) => {
    if (newValue !== undefined && newValue !== null) {
      modelValue.value = toText(newValue, prettyPrint.value ? indentSize.value : 0)
    }
  },
  { immediate: true, once: true }
)

const rewrite = (indent: number) => {
  if (!modelValue.value || !isValidJson.value) return
  modelValue.value = JSON.stringify(JSON.parse(modelValue.value), null, indent)
}

const minHeight = computed(() => {
  return props.field.componentProps?.minHeight ? `${props.field.componentProps.minHeight}px` : '300px'
})

const maxHeight = computed(() => {
  return props.field.componentProps?.maxHeight ? `${props.field.componentProps.maxHeight}px` : '600px'
})
</script>

<template>
  <div class="space-y-2" v-bind="rootAttrs">
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-2">
        <span class="text-xs text-muted-foreground">JSON</span>
        <span v-if="isValidJson" class="text-xs text-success-ink">{{ t('nadota.valid') }}</span>
        <span v-else class="text-xs text-destructive-ink">{{ t('nadota.invalid') }}</span>
      </div>
      <div v-if="editable" class="flex gap-2">
        <button
          type="button"
          @click="rewrite(indentSize)"
          :disabled="!modelValue || !isValidJson"
          class="text-xs px-2 py-1 rounded bg-secondary hover:bg-secondary/80 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {{ t('nadota.format') }}
        </button>
        <button
          type="button"
          @click="rewrite(0)"
          :disabled="!modelValue || !isValidJson"
          class="text-xs px-2 py-1 rounded bg-secondary hover:bg-secondary/80 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {{ t('nadota.minify') }}
        </button>
      </div>
    </div>

    <Textarea
      v-bind="controlAttrs"
      v-model="modelValue"
      @blur="emit('blur')"
      @focus="emit('focus')"
      :class="[
        'font-mono text-sm resize-y',
        !isValidJson && 'border-destructive',
        !editable && 'bg-muted cursor-not-allowed opacity-80 resize-none'
      ]"
      :style="{
        minHeight,
        maxHeight
      }"
      :placeholder="placeholder || field.placeholder || ''"
      :disabled="!editable"
    />
  </div>
</template>
