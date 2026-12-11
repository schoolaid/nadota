<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useVModel } from '@vueuse/core'
import { useI18n } from 'vue-i18n'
import { Button } from '@/modules/nadota/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/modules/nadota/ui/popover'
import { ScrollArea } from '@/modules/nadota/ui/scroll-area'
import { Clock, X } from 'lucide-vue-next'
import { cn } from '@/modules/nadota/utils/cn'
import type { FieldConfig } from '../../types/FieldConfig'
import { useControlAttrs } from '../../composables/useControlAttrs'

// `id`/`aria-*` de FormControl van al botón que abre el selector (antes `:id="field.id"` pisaba el
// id del form y la etiqueta apuntaba a un elemento que no existía). Ver useControlAttrs.
defineOptions({ inheritAttrs: false })
const { rootAttrs, controlAttrs } = useControlAttrs()
const { t } = useI18n()

interface TimeProps {
  format?: string // 'H:i' | 'H:i:s'
  min?: string | null
  max?: string | null
  step?: number // en segundos (60 = minutos, 1 = segundos)
}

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

// Props del campo (pueden venir en props o componentProps)
const fieldProps = computed<TimeProps>(() => {
  // Primero intentar componentProps (viene del adapter)
  const cp = props.field.componentProps
  if (typeof cp === 'object' && cp !== null && !Array.isArray(cp)) {
    return cp as TimeProps
  }
  // Fallback a props (viene directo del API)
  const p = (props.field as { props?: unknown }).props
  if (typeof p === 'object' && p !== null && !Array.isArray(p)) {
    return p as TimeProps
  }
  return {}
})

// Determinar si mostrar segundos basado en format o step
const showSeconds = computed(() => {
  const format = fieldProps.value.format
  if (format?.includes(':s') || format?.includes('s')) return true
  const step = fieldProps.value.step
  if (step && step < 60) return true
  return false
})

// Estado del popover
const open = ref(false)

// Estado interno para horas, minutos y segundos
const hours = ref<number | null>(null)
const minutes = ref<number | null>(null)
const seconds = ref<number | null>(null)

// Parsear el valor inicial
function parseTimeValue(val: string | null | undefined) {
  if (!val) {
    hours.value = null
    minutes.value = null
    seconds.value = null
    return
  }

  const parts = val.split(':')
  hours.value = parseInt(parts[0] ?? '') || 0
  minutes.value = parseInt(parts[1] ?? '') || 0
  seconds.value = parts[2] ? parseInt(parts[2]) || 0 : 0
}

// Watch para sincronizar el valor externo
watch(
  () => value.value,
  (newVal) => parseTimeValue(newVal),
  { immediate: true }
)

// Formatear el valor para mostrar
const displayValue = computed(() => {
  if (hours.value === null) return ''

  const h = String(hours.value).padStart(2, '0')
  const m = String(minutes.value ?? 0).padStart(2, '0')

  if (showSeconds.value) {
    const s = String(seconds.value ?? 0).padStart(2, '0')
    return `${h}:${m}:${s}`
  }

  return `${h}:${m}`
})

// Actualizar el modelo
function updateModel() {
  if (hours.value === null) {
    value.value = null
    return
  }

  const h = String(hours.value).padStart(2, '0')
  const m = String(minutes.value ?? 0).padStart(2, '0')
  const s = String(seconds.value ?? 0).padStart(2, '0')

  value.value = `${h}:${m}:${s}`
}

// Seleccionar hora
function selectHour(h: number) {
  hours.value = h
  if (minutes.value === null) minutes.value = 0
  if (seconds.value === null) seconds.value = 0
  updateModel()
}

// Seleccionar minuto
function selectMinute(m: number) {
  minutes.value = m
  updateModel()
}

// Seleccionar segundo
function selectSecond(s: number) {
  seconds.value = s
  updateModel()
}

// Limpiar valor
function clearValue() {
  hours.value = null
  minutes.value = null
  seconds.value = null
  value.value = null
}

// Generar opciones de horas (0-23)
const hourOptions = Array.from({ length: 24 }, (_, i) => i)

// Generar opciones de minutos basado en step
const minuteOptions = computed(() => {
  const step = fieldProps.value.step || 60
  const stepMinutes = Math.max(1, Math.floor(step / 60))
  return Array.from({ length: Math.ceil(60 / stepMinutes) }, (_, i) => i * stepMinutes).filter(m => m < 60)
})

// Generar opciones de segundos
const secondOptions = computed(() => {
  const step = fieldProps.value.step || 1
  if (step >= 60) return [0]
  return Array.from({ length: Math.ceil(60 / step) }, (_, i) => i * step).filter(s => s < 60)
})

const placeholderText = computed(() => {
  return props.placeholder || props.field.placeholder || (showSeconds.value ? 'HH:MM:SS' : 'HH:MM')
})

const isDisabled = computed(() => {
  return props.disabled || props.field.disabled || props.field.readonly
})
</script>

<template>
  <Popover v-model:open="open">
    <PopoverTrigger as-child>
      <Button
        v-bind="{ ...rootAttrs, ...controlAttrs }"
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
          <Clock class="h-4 w-4 shrink-0 text-muted-foreground/50 group-hover:text-primary/70 transition-colors" />
          <span :class="displayValue ? 'font-mono tabular-nums' : ''">{{ displayValue || placeholderText }}</span>
        </div>
        <!-- Atajo con el ratón; con el teclado se limpia con «Limpiar» del desplegable (Time-3) -->
        <X
          v-if="displayValue && !isDisabled"
          aria-hidden="true"
          class="h-4 w-4 shrink-0 text-muted-foreground/50 hover:text-destructive transition-colors"
          @click.stop="clearValue"
        />
      </Button>
    </PopoverTrigger>
    <PopoverContent class="w-auto p-0" align="start">
      <div class="flex divide-x">
        <!-- Horas -->
        <div class="flex flex-col">
          <div class="px-3 py-2 text-xs font-medium text-muted-foreground border-b">
            {{ $t('nadota.nadotaHour') }}
          </div>
          <ScrollArea class="h-[200px] w-16">
            <div class="p-1">
              <button
                v-for="h in hourOptions"
                :key="h"
                type="button"
                :class="cn(
                  'w-full px-2 py-1.5 text-sm rounded-md text-center transition-colors',
                  hours === h
                    ? 'bg-primary text-primary-foreground'
                    : 'hover:bg-muted'
                )"
                @click="selectHour(h)"
              >
                {{ String(h).padStart(2, '0') }}
              </button>
            </div>
          </ScrollArea>
        </div>

        <!-- Minutos -->
        <div class="flex flex-col">
          <div class="px-3 py-2 text-xs font-medium text-muted-foreground border-b">
            {{ $t('nadota.nadotaMinute') }}
          </div>
          <ScrollArea class="h-[200px] w-16">
            <div class="p-1">
              <button
                v-for="m in minuteOptions"
                :key="m"
                type="button"
                :class="cn(
                  'w-full px-2 py-1.5 text-sm rounded-md text-center transition-colors',
                  minutes === m
                    ? 'bg-primary text-primary-foreground'
                    : 'hover:bg-muted'
                )"
                @click="selectMinute(m)"
              >
                {{ String(m).padStart(2, '0') }}
              </button>
            </div>
          </ScrollArea>
        </div>

        <!-- Segundos (si aplica) -->
        <div v-if="showSeconds" class="flex flex-col">
          <div class="px-3 py-2 text-xs font-medium text-muted-foreground border-b">
            {{ $t('nadota.nadotaSecond') }}
          </div>
          <ScrollArea class="h-[200px] w-16">
            <div class="p-1">
              <button
                v-for="s in secondOptions"
                :key="s"
                type="button"
                :class="cn(
                  'w-full px-2 py-1.5 text-sm rounded-md text-center transition-colors',
                  seconds === s
                    ? 'bg-primary text-primary-foreground'
                    : 'hover:bg-muted'
                )"
                @click="selectSecond(s)"
              >
                {{ String(s).padStart(2, '0') }}
              </button>
            </div>
          </ScrollArea>
        </div>
      </div>

      <!-- Footer con valor actual -->
      <div class="flex items-center justify-between gap-2 p-2 border-t">
        <span class="text-sm text-muted-foreground">
          {{ displayValue || '--:--' + (showSeconds ? ':--' : '') }}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          :disabled="!displayValue"
          @click="clearValue"
        >
          {{ t('nadota.common.clear') }}
        </Button>
      </div>
    </PopoverContent>
  </Popover>
</template>
