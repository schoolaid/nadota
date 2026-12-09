<script setup lang="ts">
import { computed } from 'vue'
import { useVModel } from '@vueuse/core'
import { Input } from '@/modules/nadota/ui/input'
import type { FieldConfig } from '../../types/FieldConfig'
import { useControlAttrs } from '../../composables/useControlAttrs'
import { currencyConfig } from '../../utils/formatCurrency'

// `id`/`aria-*` de FormControl van al <input>, no al div: así la etiqueta lo enfoca (ver useControlAttrs)
defineOptions({ inheritAttrs: false })
const { rootAttrs, controlAttrs } = useControlAttrs()

interface Props {
  field: FieldConfig
  modelValue?: number | string | null
  placeholder?: string
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: null,
  disabled: false
})

const emit = defineEmits<{
  'update:modelValue': [value: number | null]
  blur: []
  focus: []
}>()

const value = useVModel(props, 'modelValue', emit, {
  passive: true,
  defaultValue: props.field.value as number ?? null
})

// El `Input` compartido no declara `modelModifiers`, así que `v-model.number`
// no coerciona nada (Vue solo auto-coerciona en elementos nativos). Hay que
// convertir a número a mano para no emitir un string.
function toNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null
  const num = Number(val)
  return Number.isNaN(num) ? null : num
}

const config = computed(() => {
  const cp = (props.field.componentProps || {}) as Record<string, unknown>
  const { symbol, symbolPosition, decimals } = currencyConfig(cp)
  return {
    // `->symbol('')` = sin símbolo: no se pinta el recuadro (antes caía a «$»)
    prefix: symbolPosition === 'prefix' ? symbol : '',
    suffix: symbolPosition === 'suffix' ? symbol : '',
    decimals,
    min:            cp.min != null ? Number(cp.min) : undefined,
    max:            cp.max != null ? Number(cp.max) : undefined,
  }
})

const step = computed(() => {
  const d = config.value.decimals
  return d > 0 ? (1 / Math.pow(10, d)).toFixed(d) : '1'
})

const placeholderText = computed(() =>
  props.placeholder || props.field.placeholder || `0.${'0'.repeat(config.value.decimals)}`
)

const isDisabled = computed(() =>
  props.disabled || props.field.disabled || props.field.readonly
)
</script>

<template>
  <div class="relative group flex" v-bind="rootAttrs">
    <!-- Prefix symbol -->
    <div
      v-if="config.prefix"
      class="flex items-center justify-center px-3 bg-muted/50 border border-r-0 border-border/30 rounded-l-md pointer-events-none transition-colors group-focus-within:bg-primary/10 group-focus-within:border-primary/30 shrink-0 dark:bg-muted/60 dark:border-border"
    >
      <span class="text-sm font-medium text-muted-foreground group-focus-within:text-primary/80 transition-colors">
        {{ config.prefix }}
      </span>
    </div>

    <Input
      v-bind="controlAttrs"
      :model-value="value"
      type="number"
      :placeholder="placeholderText"
      :disabled="isDisabled"
      :required="field.required"
      :min="config.min"
      :max="config.max"
      :step="step"
      class="font-mono tabular-nums"
      :class="[
        field.className,
        config.prefix ? 'rounded-l-none' : '',
        config.suffix ? 'rounded-r-none' : '',
      ]"
      @update:model-value="(val) => (value = toNumber(val))"
      @blur="emit('blur')"
      @focus="emit('focus')"
    />

    <!-- Suffix symbol -->
    <div
      v-if="config.suffix"
      class="flex items-center justify-center px-3 bg-muted/50 border border-l-0 border-border/30 rounded-r-md pointer-events-none transition-colors group-focus-within:bg-primary/10 group-focus-within:border-primary/30 shrink-0 dark:bg-muted/60 dark:border-border"
    >
      <span class="text-sm font-medium text-muted-foreground group-focus-within:text-primary/80 transition-colors">
        {{ config.suffix }}
      </span>
    </div>
  </div>
</template>
