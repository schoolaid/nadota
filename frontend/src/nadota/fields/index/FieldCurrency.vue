<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { currencyConfig, formatCurrency } from '../../utils/formatCurrency'
import EmptyValue from './EmptyValue.vue'

const props = defineProps<BaseFieldProps>()

const value = useFieldValue(() => props.field, () => props.item)

// Las columnas salen de `/fields` (sin modelo): un símbolo que depende de la fila (p. ej. la moneda
// del acuerdo en el panel central) solo viene en las props del field de cada fila.
const rowProps = computed(() => {
  const attributes = (props.item as { attributes?: Array<{ key: string; props?: Record<string, unknown> }> } | undefined)?.attributes
  return Array.isArray(attributes) ? attributes.find((a) => a.key === props.field.key)?.props : undefined
})

const config = computed(() => currencyConfig({
  ...(props.field.componentProps as Record<string, unknown> | undefined),
  ...rowProps.value,
}))

// El signo va en el texto (no solo en rojo): ver formatCurrency
const formatted = computed(() => formatCurrency(value.value, config.value))
</script>

<template>
  <div class="text-right">
    <span
      v-if="formatted"
      class="inline-flex items-baseline gap-1 tabular-nums tracking-tight text-sm"
    >
      <span v-if="config.symbol && config.symbolPosition === 'prefix'" class="text-muted-foreground/60 text-xs">{{ config.symbol }}</span>
      <span class="font-medium" :class="formatted.negative ? 'text-destructive' : 'text-foreground'">{{ formatted.text }}</span>
      <span v-if="config.symbol && config.symbolPosition === 'suffix'" class="text-muted-foreground/60 text-xs">{{ config.symbol }}</span>
    </span>
    <EmptyValue v-else />
  </div>
</template>
