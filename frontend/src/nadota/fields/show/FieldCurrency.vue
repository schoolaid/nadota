<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { currencyConfig, formatCurrency } from '../../utils/formatCurrency'
import EmptyValue from './EmptyValue.vue'

const props = defineProps<BaseFieldProps>()

const value = useFieldValue(() => props.field, () => props.item)

const config = computed(() => currencyConfig(props.field.componentProps as Record<string, unknown> | undefined))

// El signo va en el texto (no solo en rojo): ver formatCurrency
const formatted = computed(() => formatCurrency(value.value, config.value))
</script>

<template>
  <div>
    <div v-if="formatted" class="inline-flex items-baseline gap-1 font-mono tabular-nums tracking-tight">
      <span v-if="config.symbol && config.symbolPosition === 'prefix'" class="text-muted-foreground/60 text-xs">{{ config.symbol }}</span>
      <span :class="formatted.negative ? 'text-destructive' : 'text-foreground'">{{ formatted.text }}</span>
      <span v-if="config.symbol && config.symbolPosition === 'suffix'" class="text-muted-foreground/60 text-xs">{{ config.symbol }}</span>
    </div>
    <EmptyValue v-else />
  </div>
</template>
