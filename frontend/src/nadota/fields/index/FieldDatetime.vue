<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { parseDate, isTimeOnlyFormat, parseTime, formatTime } from '../../utils/dateParser'
import { parseWallDateTime } from '../../utils/wallDateTime'
import { useNadotaDates } from '@/modules/nadota/composables/utilities/useNadotaDates'

const props = defineProps<BaseFieldProps>()
const tzStore = useNadotaDates()

const value = useFieldValue(() => props.field, () => props.item)

const isTimeOnly = computed(() => {
  if (props.field.componentProps?.timeOnly) return true
  return isTimeOnlyFormat(value.value)
})

const displayValue = computed(() => {
  if (isTimeOnly.value) {
    const time = parseTime(value.value)
    if (!time) return null
    return formatTime(time)
  }

  // Hora de pared del backend leída en la zona del tenant, no en la del browser (ver parseWallDateTime);
  // parseDate queda para formatos d/m/Y.
  const date = parseWallDateTime(value.value, tzStore.timezone) ?? parseDate(value.value)
  if (!date) return null
  return tzStore.formatDateShort(date)
})
</script>

<template>
  <span v-if="displayValue" class="text-sm text-foreground tabular-nums">{{ displayValue }}</span>
  <span v-else class="text-muted-foreground/50">—</span>
</template>
