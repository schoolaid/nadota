<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { parseDate } from '../../utils/dateParser'
import { useNadotaDates } from '@/modules/nadota/composables/utilities/useNadotaDates'
import EmptyValue from './EmptyValue.vue'

const props = defineProps<BaseFieldProps>()
const tzStore = useNadotaDates()

const value = useFieldValue(() => props.field, () => props.item)

const displayValue = computed(() => {
  // «YYYY-MM-DD» es un día de calendario: va como texto para que el store no lo corra de día. Como
  // Date (medianoche del browser) un browser al este del tenant mostraba el día anterior.
  if (typeof value.value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.value.trim())) {
    return tzStore.formatDateOnly(value.value.trim())
  }
  const date = parseDate(value.value)
  if (!date) return null
  return tzStore.formatDateOnly(date)
})
</script>

<template>
  <span v-if="displayValue" class="text-sm text-foreground tabular-nums">{{ displayValue }}</span>
  <EmptyValue v-else />
</template>
