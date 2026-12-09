<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import EmptyValue from './EmptyValue.vue'
import { formatPercentage } from '../../utils/formatPercentage'

const props = defineProps<BaseFieldProps>()

const value = useFieldValue(() => props.field, () => props.item)

const displayValue = computed(() => formatPercentage(value.value, props.field.componentProps?.decimals))
</script>

<template>
  <div class="text-sm text-right">
    <span v-if="displayValue !== null" class="text-foreground tabular-nums tracking-tight">
      {{ displayValue }}<span class="ml-0.5 text-xs text-muted-foreground">%</span>
    </span>
    <EmptyValue v-else />
  </div>
</template>
