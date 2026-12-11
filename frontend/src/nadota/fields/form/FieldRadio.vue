<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RadioGroup, RadioGroupItem } from '@/modules/nadota/ui/radio-group'
import { Label } from '@/modules/nadota/ui/label'
import type { FieldConfig } from '../../types/FieldConfig'

interface Props {
  field: FieldConfig
  modelValue?: string | number | null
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

const fieldOptions = computed(() => {
  return props.field.options || props.field.componentProps?.options || []
})

const value = computed({
  get: () => {
    const raw = props.modelValue ?? props.field.value
    return raw === null || raw === undefined ? '' : String(raw)
  },
  set: (newValue) => {
    // reka-ui siempre entrega el string de RadioGroupItem `value`; mapear de
    // vuelta al `option.value` original para no convertir un enum numérico
    // en string en cada selección (mismo patrón que FieldSelect.vue).
    const matchedOption = fieldOptions.value.find((opt: { value: unknown }) => String(opt.value) === newValue)
    emit('update:modelValue', matchedOption ? matchedOption.value : newValue)
  }
})

const isDisabled = computed(() => {
  return props.disabled || props.field.disabled || props.field.readonly
})

const getOptionLabel = (label: string) => {
  return te(label) ? t(label) : label
}

const layout = computed(() => {
  return props.field.componentProps?.layout || 'vertical'
})

const variant = computed(() => {
  return props.field.componentProps?.variant || 'default'
})
</script>

<template>
  <RadioGroup
    v-model="value"
    :disabled="isDisabled"
    :class="[
      layout === 'horizontal' ? 'flex flex-wrap gap-4' : 'flex flex-col gap-2'
    ]"
  >
    <div
      v-for="option in fieldOptions"
      :key="option.value"
      :class="[
        'group flex items-center gap-3 transition-colors',
        variant === 'card' && 'rounded-lg border border-border/50 px-4 py-3 hover:bg-muted/40 hover:border-border cursor-pointer dark:border-border dark:bg-input/30 dark:hover:bg-muted/60',
        variant === 'card' && value === String(option.value) && 'border-primary/60 bg-primary/5 dark:border-primary dark:bg-primary/15'
      ]"
    >
      <RadioGroupItem
        :id="`${field.id}-${option.value}`"
        :value="String(option.value)"
        :disabled="isDisabled || option.disabled"
        class="shrink-0"
      />
      <Label
        :for="`${field.id}-${option.value}`"
        :class="[
          'font-normal cursor-pointer flex-1 transition-colors',
          (isDisabled || option.disabled) && 'text-muted-foreground cursor-not-allowed'
        ]"
      >
        <span class="block text-sm">{{ getOptionLabel(option.label) }}</span>
        <span
          v-if="option.description"
          class="block text-xs text-muted-foreground mt-0.5"
        >
          {{ getOptionLabel(option.description) }}
        </span>
      </Label>
    </div>
  </RadioGroup>
</template>
