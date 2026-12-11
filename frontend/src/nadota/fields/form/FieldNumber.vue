<script setup lang="ts">
import { computed } from 'vue'
import { Hash } from 'lucide-vue-next'
import { Input } from '@/modules/nadota/ui/input'
import type { FieldConfig } from '../../types/FieldConfig'
import { useControlAttrs } from '../../composables/useControlAttrs'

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
  disabled: false
})

const emit = defineEmits<{
  'update:modelValue': [value: number | null | undefined]
  blur: []
  focus: []
}>()

/**
 * Convierte string/number a number o null/undefined
 * Retorna undefined cuando el valor está vacío para que el schema lo trate como "no proporcionado"
 */
function toNumber(val: unknown): number | null | undefined {
  // Valores vacíos retornan undefined (no proporcionado)
  if (val === null || val === undefined || val === '') return undefined
  // Convertir a número
  const num = Number(val)
  // Si no es un número válido, retornar undefined
  return isNaN(num) ? undefined : num
}

/**
 * Maneja el input y emite el valor correcto
 * - Valores vacíos emiten null: borrar el número es la forma de vaciarlo (no hay botón «nulo»)
 * - Valores numéricos emiten el número
 */
function handleInput(val: unknown) {
  // Si está vacío, emitir null (compatible con schemas nullable)
  if (val === null || val === undefined || val === '') {
    emit('update:modelValue', null)
    return
  }
  // Convertir a número
  const num = Number(val)
  // Si es un número válido, emitirlo; si no, emitir null
  emit('update:modelValue', isNaN(num) ? null : num)
}

const value = computed(() => {
  // Primero verificar modelValue (prioridad)
  if (props.modelValue !== undefined) {
    // Si es null explícito, mantenerlo como null
    if (props.modelValue === null) return null
    // Si es string vacío, retornar cadena vacía para el input
    if (props.modelValue === '') return ''
    // Convertir a número
    return toNumber(props.modelValue)
  }
  // Luego verificar field.value
  if (props.field.value !== undefined && props.field.value !== null) {
    return toNumber(props.field.value)
  }
  // Sin valor - retornar cadena vacía para el input
  return ''
})

const placeholderText = computed(() => {
  return props.placeholder || props.field.placeholder || ''
})

const isDisabled = computed(() => {
  return props.disabled || props.field.disabled || props.field.readonly
})

const min = computed(() => props.field.componentProps?.min)
const max = computed(() => props.field.componentProps?.max)
const step = computed(() => props.field.componentProps?.step ?? 'any')

/**
 * Si mostrar el icono (por defecto no, para números se ve mejor sin icono)
 */
const showIcon = computed(() => props.field.componentProps?.showIcon === true)
</script>

<template>
  <div class="flex items-center gap-2" v-bind="rootAttrs">
    <div class="relative flex-1">
      <Hash
        v-if="showIcon"
        class="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/50 pointer-events-none"
      />
      <Input
        v-bind="controlAttrs"
        :model-value="value ?? ''"
        type="number"
        :placeholder="placeholderText"
        :disabled="isDisabled"
        :required="field.required"
        :min="min"
        :max="max"
        :step="step"
        class="tabular-nums"
        :class="[field.className, showIcon ? 'pl-9' : '']"
        @update:model-value="handleInput"
        @blur="emit('blur')"
        @focus="emit('focus')"
      />
    </div>
  </div>
</template>
