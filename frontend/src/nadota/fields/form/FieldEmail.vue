<script setup lang="ts">
import { computed } from 'vue'
import { useVModel } from '@vueuse/core'
import { Mail } from 'lucide-vue-next'
import { Input } from '@/modules/nadota/ui/input'
import type { FieldConfig } from '../../types/FieldConfig'
import { useControlAttrs } from '../../composables/useControlAttrs'

// `id`/`aria-*` de FormControl van al <input>, no al div (ver useControlAttrs)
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
  return props.placeholder || props.field.placeholder || 'email@example.com'
})

const isDisabled = computed(() => {
  return props.disabled || props.field.disabled || props.field.readonly
})
</script>

<template>
  <div class="relative" v-bind="rootAttrs">
    <Mail class="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/50 pointer-events-none" />
    <Input
      v-bind="controlAttrs"
      v-model="value"
      type="email"
      autocomplete="off"
      :placeholder="placeholderText"
      :disabled="isDisabled"
      :required="field.required"
      class="pl-9"
      :class="field.className"
      @blur="emit('blur')"
      @focus="emit('focus')"
    />
  </div>
</template>
