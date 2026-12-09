<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useVModel } from '@vueuse/core'
import { Button } from '@/modules/nadota/ui/button'
import { Input } from '@/modules/nadota/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/modules/nadota/ui/popover'
import { Pipette, X } from 'lucide-vue-next'
import { cn } from '@/modules/nadota/utils/cn'
import type { FieldConfig } from '../../types/FieldConfig'

interface Props {
  field: FieldConfig
  modelValue?: string | null
  placeholder?: string
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: null,
  disabled: false
})

const emit = defineEmits<{
  'update:modelValue': [value: string | null]
  blur: []
  focus: []
}>()

const value = useVModel(props, 'modelValue', emit, {
  passive: true,
  defaultValue: (props.field.value as string) ?? null
})

// Estado del popover
const open = ref(false)

// Color temporal mientras se edita
const tempColor = ref(value.value || '#000000')

// Sincronizar cuando cambia el valor externo
watch(
  () => value.value,
  (newVal) => {
    tempColor.value = newVal || '#000000'
  }
)

// Colores predefinidos comunes
const presetColors = [
  // Row 1 - Básicos
  '#000000', '#FFFFFF', '#FF0000', '#00FF00', '#0000FF', '#FFFF00', '#00FFFF', '#FF00FF',
  // Row 2 - Grises
  '#F8F9FA', '#E9ECEF', '#DEE2E6', '#CED4DA', '#ADB5BD', '#6C757D', '#495057', '#343A40',
  // Row 3 - Colores suaves
  '#FFE5E5', '#FFF0E5', '#FFFDE5', '#E5FFE5', '#E5F9FF', '#E5E5FF', '#FFE5FF', '#FFE5F0',
  // Row 4 - Colores vivos
  '#FF6B6B', '#FFA94D', '#FFD43B', '#69DB7C', '#4DABF7', '#748FFC', '#DA77F2', '#F783AC',
]

// Aplicar color
function applyColor(color: string) {
  value.value = color
  tempColor.value = color
}

// Aplicar desde input nativo
function handleNativeColorChange(event: Event) {
  const target = event.target as HTMLInputElement
  tempColor.value = target.value
  value.value = target.value
}

// Limpiar valor
function clearValue() {
  value.value = null
  tempColor.value = '#000000'
}

// Validar formato hex
function isValidHex(color: string): boolean {
  return /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(color)
}

// Manejar input manual
function handleManualInput(event: Event) {
  const target = event.target as HTMLInputElement
  let inputValue = target.value

  // Agregar # si no lo tiene
  if (inputValue && !inputValue.startsWith('#')) {
    inputValue = '#' + inputValue
  }

  if (isValidHex(inputValue)) {
    value.value = inputValue.toUpperCase()
    tempColor.value = inputValue.toUpperCase()
  }
}

const placeholderText = computed(() => {
  return props.placeholder || props.field.placeholder || '#000000'
})

const isDisabled = computed(() => {
  return props.disabled || props.field.disabled || props.field.readonly
})

const displayValue = computed(() => {
  return value.value || ''
})
</script>

<template>
  <Popover v-model:open="open">
    <PopoverTrigger as-child>
      <Button
        :id="field.id"
        variant="field"
        role="combobox"
        :aria-expanded="open"
        :class="cn(
          'w-full justify-between font-normal group',
          !displayValue && 'text-muted-foreground'
        )"
        :disabled="isDisabled"
      >
        <div class="flex items-center gap-2">
          <!-- Color preview -->
          <div
            class="h-5 w-5 rounded-md border border-border/70 shrink-0 shadow-sm transition-transform group-hover:scale-110"
            :style="{ backgroundColor: displayValue || '#FFFFFF' }"
          />
          <span class="font-mono text-sm tabular-nums">{{ displayValue || placeholderText }}</span>
        </div>
        <div class="flex items-center gap-1">
          <X
            v-if="displayValue && !isDisabled"
            class="h-4 w-4 shrink-0 text-muted-foreground/50 hover:text-destructive transition-colors"
            @click.stop="clearValue"
          />
          <Pipette class="h-4 w-4 shrink-0 text-muted-foreground/50 group-hover:text-primary/70 transition-colors" />
        </div>
      </Button>
    </PopoverTrigger>
    <PopoverContent class="w-[280px] p-3" align="start">
      <!-- Color picker nativo -->
      <div class="flex items-center gap-2 mb-3">
        <div class="relative">
          <input
            type="color"
            :value="tempColor"
            class="w-10 h-10 rounded cursor-pointer border border-border"
            @input="handleNativeColorChange"
          />
        </div>
        <Input
          :model-value="displayValue"
          placeholder="#000000"
          class="font-mono text-sm flex-1"
          maxlength="7"
          @blur="handleManualInput"
          @keyup.enter="handleManualInput"
        />
      </div>

      <!-- Colores predefinidos -->
      <div class="grid grid-cols-8 gap-1.5">
        <button
          v-for="color in presetColors"
          :key="color"
          type="button"
          class="w-7 h-7 rounded border border-border/30 transition-all hover:scale-110 hover:border-border"
          :class="{ 'ring-2 ring-primary ring-offset-1': value === color }"
          :style="{ backgroundColor: color }"
          :title="color"
          @click="applyColor(color)"
        />
      </div>

      <!-- Footer -->
      <div class="flex items-center justify-between mt-3 pt-3 border-t">
        <span class="text-xs text-muted-foreground font-mono">
          {{ displayValue || $t('nadota.nadotaNoColor') }}
        </span>
        <Button
          variant="outline"
          size="sm"
          :disabled="!displayValue"
          @click="clearValue"
        >
          {{ $t('nadota.common.clear') }}
        </Button>
      </div>
    </PopoverContent>
  </Popover>
</template>
