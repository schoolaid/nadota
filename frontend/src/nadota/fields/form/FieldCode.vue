<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import { useVModel } from '@vueuse/core'
import { Textarea } from '@/modules/nadota/ui/textarea'
import type { FieldConfig } from '../../types/FieldConfig'
import { useControlAttrs } from '../../composables/useControlAttrs'
import { codeValue } from '../codeValue'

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

const modelValue = useVModel(props, 'modelValue', emit, {
  passive: true,
  defaultValue: ''
})

const language = ref(props.field.componentProps?.language || 'javascript')
const tabSize = ref(props.field.componentProps?.tabSize || 4)

const editable = computed(() => {
  if (props.disabled || props.field.disabled || props.field.readonly) return false
  return props.field.componentProps?.editable ?? true
})

// Solo semilla el valor inicial desde field.value. `once: true` evita que un
// field.value recreado luego del montaje pise lo que el usuario ya escribió.
watch(
  () => props.field.value,
  (newValue) => {
    // Un objeto o lista (Code sobre una columna JSON) como JSON: con String() el textarea mostraba
    // «[object Object]» y guardar sin tocar lo escribía encima de los datos
    const text = codeValue(newValue)
    if (text !== null) {
      modelValue.value = text
    }
  },
  { immediate: true, once: true }
)

// Tab mete espacios; para salir del editor con el teclado, Escape y después Tab (si no, el foco
// quedaba atrapado en el textarea)
let tabReleased = false

const handleKeyDown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') {
    tabReleased = true
    return
  }
  if (event.key === 'Tab' && tabReleased) {
    tabReleased = false
    return
  }
  tabReleased = false
  if (event.key === 'Tab' && !event.shiftKey && editable.value) {
    event.preventDefault()
    const target = event.target as HTMLTextAreaElement
    const start = target.selectionStart
    const end = target.selectionEnd

    const spaces = ' '.repeat(tabSize.value)
    const newValue = modelValue.value.substring(0, start) + spaces + modelValue.value.substring(end)

    modelValue.value = newValue

    setTimeout(() => {
      target.selectionStart = target.selectionEnd = start + tabSize.value
    }, 0)
  }
}

const minHeight = computed(() => {
  return props.field.componentProps?.minHeight ? `${props.field.componentProps.minHeight}px` : '300px'
})

const maxHeight = computed(() => {
  return props.field.componentProps?.maxHeight ? `${props.field.componentProps.maxHeight}px` : '600px'
})
</script>

<template>
  <div class="relative" v-bind="rootAttrs">
    <div class="absolute top-2 right-2 text-xs text-muted-foreground bg-secondary px-2 py-1 rounded z-10">
      {{ language }}
    </div>
    <Textarea
      v-bind="controlAttrs"
      v-model="modelValue"
      :class="[
        'font-mono text-sm resize-y',
        !editable && 'bg-muted cursor-not-allowed opacity-80 resize-none'
      ]"
      :style="{
        tabSize: tabSize,
        minHeight,
        maxHeight
      }"
      :placeholder="placeholder || field.placeholder || undefined"
      :disabled="!editable"
      @keydown="handleKeyDown"
      @blur="emit('blur')"
      @focus="emit('focus')"
      rows="12"
    />
  </div>
</template>
