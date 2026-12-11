<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import EmptyValue from './EmptyValue.vue'
import { formatNumber } from '../../utils/formatNumber'

const props = defineProps<BaseFieldProps>()

const value = useFieldValue(() => props.field, () => props.item)

// es-ES ponía «12,5»; ver formatNumber
const displayValue = computed(() => formatNumber(value.value))
</script>

<template>
  <div class="text-sm text-right">
    <span v-if="displayValue !== null" class="text-foreground tabular-nums tracking-tight">
      {{ displayValue }}
    </span>
    <EmptyValue v-else />
  </div>
</template>
