<script setup lang="ts">
import { computed } from 'vue'
import { Input } from '@/modules/nadota/ui/input'
import type { FieldConfig } from '../../types/FieldConfig'
import { useControlAttrs } from '../../composables/useControlAttrs'

/**
 * Porcentaje (`Percentage` del paquete PHP): se escribe y se guarda el número tal cual (12.5 = 12.5 %,
 * sin dividir entre 100). `min`/`max`/`step` vienen de `props` del field (default 0, 100, 0.01).
 */

// `id`/`aria-*` de FormControl van al <input>, no al div (ver useControlAttrs)
defineOptions({ inheritAttrs: false })
const { rootAttrs, controlAttrs } = useControlAttrs()

interface Props {
  field: FieldConfig
  modelValue?: number | string | null
  placeholder?: string
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: undefined,
  disabled: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: number | null]
  blur: []
  focus: []
}>()

function toNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null
  const num = Number(val)
  return Number.isNaN(num) ? null : num
}

// El `Input` compartido no declara `modelModifiers`: `v-model.number` no convierte nada, así que el
// texto se pasa a número a mano. Vacío emite null (borrar el número es la forma de vaciarlo).
function handleInput(val: unknown) {
  emit('update:modelValue', toNumber(val))
}

const value = computed(() => {
  const raw = props.modelValue !== undefined ? props.modelValue : props.field.value
  return toNumber(raw) ?? ''
})

const placeholderText = computed(() => props.placeholder || props.field.placeholder || '0')

const isDisabled = computed(() => props.disabled || props.field.disabled || props.field.readonly)

// `null` del backend = sin tope; solo una prop ausente toma el default
const bound = (name: 'min' | 'max', fallback: number) => {
  const componentProps = props.field.componentProps
  return componentProps && name in componentProps ? (componentProps[name] as number | null) : fallback
}
const min = computed(() => bound('min', 0))
const max = computed(() => bound('max', 100))
const step = computed(() => props.field.componentProps?.step ?? 0.01)
</script>

<template>
  <div class="relative" v-bind="rootAttrs">
    <Input
      v-bind="controlAttrs"
      :model-value="value"
      type="number"
      inputmode="decimal"
      :placeholder="placeholderText"
      :disabled="isDisabled"
      :required="field.required"
      :min="min ?? undefined"
      :max="max ?? undefined"
      :step="step"
      class="pr-8 tabular-nums"
      :class="field.className"
      @update:model-value="handleInput"
      @blur="emit('blur')"
      @focus="emit('focus')"
    />
    <span
      class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground"
      aria-hidden="true"
    >
      %
    </span>
  </div>
</template>
