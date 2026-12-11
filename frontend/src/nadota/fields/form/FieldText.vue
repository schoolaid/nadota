<script setup lang="ts">
import { computed } from 'vue'
import { useVModel } from '@vueuse/core'
import { Type } from 'lucide-vue-next'
import { Input } from '@/modules/nadota/ui/input'
import type { FieldConfig } from '../../types/FieldConfig'
import { useControlAttrs } from '../../composables/useControlAttrs'

// `id`/`aria-*` de FormControl van al <input>, no al div (ver useControlAttrs)
defineOptions({ inheritAttrs: false })
const { rootAttrs, controlAttrs } = useControlAttrs()

interface Props {
  field: FieldConfig
  modelValue?: string | number | null
  placeholder?: string
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  disabled: false
})

const emit = defineEmits<{
  'update:modelValue': [value: string | number | null]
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

const showIcon = computed(() => props.field.componentProps?.showIcon === true)
const fieldIcon = computed(() => props.field.icon)
</script>

<template>
  <div class="relative" v-bind="rootAttrs">
    <component
      v-if="showIcon || fieldIcon"
      :is="fieldIcon || Type"
      class="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/50 pointer-events-none"
    />
    <Input
      v-bind="controlAttrs"
      v-model="value"
      type="text"
      autocomplete="off"
      :placeholder="placeholderText"
      :disabled="isDisabled"
      :required="field.required"
      :maxlength="field.componentProps?.maxLength"
      :class="[field.className, (showIcon || fieldIcon) ? 'pl-9' : '']"
      @blur="emit('blur')"
      @focus="emit('focus')"
    />
  </div>
</template>
