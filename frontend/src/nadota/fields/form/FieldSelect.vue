<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/modules/nadota/ui/select'
import { X } from 'lucide-vue-next'
import type { FieldConfig, FieldOption } from '../../types/FieldConfig'
import { useControlAttrs } from '../../composables/useControlAttrs'

// `id`/`aria-*` de FormControl van al trigger: la raíz `Select` no pinta elemento y se perdían
defineOptions({ inheritAttrs: false })
const { rootAttrs, controlAttrs } = useControlAttrs()

interface Props {
  field: FieldConfig
  modelValue?: string | number | null
  placeholder?: string
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: null,
  disabled: false
})

const emit = defineEmits<{
  'update:modelValue': [value: string | number | null]
  blur: []
  focus: []
}>()

const { t, te } = useI18n()

const value = computed({
  get: () => {
    const val = props.modelValue !== undefined ? props.modelValue : props.field.value
    return val !== null && val !== undefined ? String(val) : ''
  },
  set: (newValue) => {
    const options = fieldOptions.value
    const matchedOption = options.find(opt => String(opt.value) === newValue)
    emit('update:modelValue', matchedOption ? matchedOption.value : newValue)
  }
})

const fieldOptions = computed(() => {
  const options: FieldOption[] = props.field.options || props.field.componentProps?.options || []
  // Filtrar opciones con valores vacíos, null o undefined (reka-ui no los permite)
  return options.filter(opt => opt.value !== null && opt.value !== undefined && opt.value !== '')
})

const shouldTranslateLabels = computed(() => {
  return props.field.componentProps?.translateLabels === true
})

// El prop `placeholder` ya viene traducido por CreateFormField: pasarlo otra vez por `t()` rompe
// con textos que el compilador de vue-i18n interpreta (`@`, `{`, `|`).
const placeholderText = computed(() => {
  if (props.placeholder) return props.placeholder
  const key = props.field.placeholder || 'selectOption'
  return te(key) ? t(key) : key
})

const isDisabled = computed(() => {
  return props.disabled || props.field.disabled || props.field.readonly
})

// Un select opcional (o `->clearable()`) se puede dejar vacío otra vez; antes, una vez elegido, no
const canClear = computed(() =>
  !isDisabled.value && value.value !== '' && (!props.field.required || props.field.componentProps?.clearable === true),
)

const clear = () => emit('update:modelValue', null)

const getOptionLabel = (label: string) => {
  if (!shouldTranslateLabels.value) return label
  return te(label) ? t(label) : label
}
</script>

<template>
  <div class="relative w-full" v-bind="rootAttrs">
  <Select v-model="value" :disabled="isDisabled">
    <SelectTrigger :id="field.id" v-bind="controlAttrs" :class="['w-full', canClear && 'pr-14']">
      <SelectValue :placeholder="placeholderText" />
    </SelectTrigger>
    <SelectContent class="w-full max-h-[280px]">
      <SelectItem
        v-for="option in fieldOptions"
        :key="option.value"
        :value="String(option.value)"
        class="cursor-pointer"
      >
        <div class="flex items-center gap-2">
          <div
            v-if="option.color"
            class="h-3 w-3 rounded-full shrink-0 border border-border/30"
            :style="{ backgroundColor: option.color }"
          />
          <component
            v-if="option.icon"
            :is="option.icon"
            class="h-4 w-4 text-muted-foreground shrink-0"
          />
          <span>{{ getOptionLabel(option.label) }}</span>
        </div>
      </SelectItem>
    </SelectContent>
  </Select>
    <button
      v-if="canClear"
      type="button"
      class="absolute right-8 top-1/2 -translate-y-1/2 h-6 w-6 inline-flex items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground"
      :title="t('nadota.clearSelection')"
      :aria-label="t('nadota.clearSelection')"
      @click="clear"
    >
      <X class="h-3.5 w-3.5" />
    </button>
  </div>
</template>
