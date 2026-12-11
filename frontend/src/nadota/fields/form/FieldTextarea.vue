<script setup lang="ts">
import { computed } from 'vue'
import { useVModel } from '@vueuse/core'
import { AlignLeft } from 'lucide-vue-next'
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
  'update:modelValue': [value: string | null]
  blur: []
  focus: []
}>()

const value = useVModel(props, 'modelValue', emit, {
  passive: true,
  defaultValue: props.field.value as string ?? ''
})

const placeholderText = computed(() => {
  return props.placeholder || props.field.placeholder || ''
})

const isDisabled = computed(() => {
  return props.disabled || props.field.disabled || props.field.readonly
})

const rows = computed(() => {
  return props.field.componentProps?.rows ?? 3
})

const maxLength = computed(() => props.field.componentProps?.maxLength)
const showCharCount = computed(() => props.field.componentProps?.showCharCount === true)
const showIcon = computed(() => props.field.componentProps?.showIcon === true)

const charCount = computed(() => {
  return value.value?.length ?? 0
})

const charCountText = computed(() => {
  if (maxLength.value) {
    return `${charCount.value}/${maxLength.value}`
  }
  return String(charCount.value)
})

const isNearLimit = computed(() => {
  if (!maxLength.value) return false
  return charCount.value >= maxLength.value * 0.9
})
</script>

<template>
  <div class="relative" v-bind="rootAttrs">
    <AlignLeft
      v-if="showIcon"
      class="absolute left-3 top-3 h-4 w-4 text-muted-foreground/50 pointer-events-none"
    />
    <Textarea
      v-bind="controlAttrs"
      v-model="value"
      :placeholder="placeholderText"
      :disabled="isDisabled"
      :required="field.required"
      :rows="rows"
      :maxlength="maxLength"
      class="resize-y min-h-[80px]"
      :class="[field.className, showIcon ? 'pl-9' : '', showCharCount ? 'pb-7' : '']"
      @blur="emit('blur')"
      @focus="emit('focus')"
    />
    <span
      v-if="showCharCount"
      class="absolute right-3 bottom-2 text-xs tabular-nums transition-colors"
      :class="isNearLimit ? 'text-destructive font-medium' : 'text-muted-foreground/60'"
    >
      {{ charCountText }}
    </span>
  </div>
</template>
