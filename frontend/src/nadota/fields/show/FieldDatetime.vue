<script setup lang="ts">
import { computed } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { parseDate, isTimeOnlyFormat, parseTime, formatTime } from '../../utils/dateParser'
import { parseWallDateTime } from '../../utils/wallDateTime'
import { useNadotaDates } from '@/modules/nadota/composables/utilities/useNadotaDates'
import { CalendarClock, Clock } from 'lucide-vue-next'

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
  return tzStore.formatDateTime(date)
})

/**
 * Icono apropiado según el tipo
 */
const IconComponent = computed(() => isTimeOnly.value ? Clock : CalendarClock)
</script>

<template>
  <div>
    <div v-if="displayValue" class="inline-flex items-center gap-1.5">
      <component :is="IconComponent" class="h-3.5 w-3.5 text-muted-foreground" />
      <span class="text-foreground">{{ displayValue }}</span>
    </div>
    <span v-else class="text-muted-foreground/50 text-xs">—</span>
  </div>
</template>
