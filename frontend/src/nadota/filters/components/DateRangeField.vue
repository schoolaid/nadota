<script setup lang="ts">
import { computed } from 'vue'
import { type DateValue, parseDate } from '@internationalized/date'
import type { DateRangeFilterFieldConfig } from '../types'
import { Button } from '@/modules/nadota/ui/button'
import { Calendar } from '@/modules/nadota/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/modules/nadota/ui/popover'
import { Calendar as CalendarIcon } from 'lucide-vue-next'
import { cn } from '@/modules/nadota/utils/cn'

interface Props {
  field: DateRangeFilterFieldConfig
  dateFrom?: DateValue | string
  dateTo?: DateValue | string
  compact?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  compact: false
})

const emit = defineEmits<{
  'update:dateFrom': [value: DateValue | undefined]
  'update:dateTo': [value: DateValue | undefined]
}>()

// Convert string to DateValue if needed
const toDateValue = (date: DateValue | string | undefined): DateValue | undefined => {
  if (!date) return undefined

  // If it's already a DateValue, return it
  if (typeof date === 'object' && 'year' in date) {
    return date
  }

  // If it's a string, parse it to DateValue
  if (typeof date === 'string') {
    // Validate the string format before parsing
    // Should be YYYY-MM-DD format
    const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/

    if (!isoDatePattern.test(date)) {
      // Invalid format, return undefined silently
      return undefined
    }

    try {
      // parseDate expects ISO format: YYYY-MM-DD
      return parseDate(date)
    } catch (e) {
      console.error('Error parsing date:', date, e)
      return undefined
    }
  }

  return undefined
}

// Format DateValue to Spanish date string
const formatDate = (date: DateValue | string | undefined): string => {
  if (!date) return ''

  // Convert to DateValue first
  const dateValue = toDateValue(date)
  if (!dateValue) return ''

  // Format the DateValue
  const utcDate = new Date(Date.UTC(dateValue.year, dateValue.month - 1, dateValue.day))

  return new Intl.DateTimeFormat('es-ES', {
    dateStyle: 'medium',
    timeZone: 'UTC'
  }).format(utcDate)
}

// Internal values as DateValue objects for Calendar component
const dateFromValue = computed({
  get: () => toDateValue(props.dateFrom),
  set: (value) => emit('update:dateFrom', value)
})

const dateToValue = computed({
  get: () => toDateValue(props.dateTo),
  set: (value) => emit('update:dateTo', value)
})
</script>

<template>
  <div class="flex items-center gap-2 flex-wrap">
    <!-- Date From -->
    <Popover>
      <PopoverTrigger as-child>
        <Button
          variant="field"
          :class="cn(
            compact ? 'h-8 w-[140px] text-xs' : 'h-10 w-[180px]',
            'justify-start text-left font-normal',
            !dateFromValue && 'text-muted-foreground',
          )"
        >
          <CalendarIcon :class="compact ? 'mr-2 h-3.5 w-3.5' : 'mr-2 h-4 w-4'" />
          {{ dateFromValue ? formatDate(dateFromValue) : (field.labelFrom || field.placeholder || $t('nadota.common.from')) }}
        </Button>
      </PopoverTrigger>
      <PopoverContent class="w-auto p-0">
        <Calendar
          v-model="dateFromValue"
          :min-value="field.minDate"
          :max-value="field.maxDate"
          initial-focus
        />
      </PopoverContent>
    </Popover>

    <span :class="compact ? 'text-xs' : 'text-sm'" class="text-muted-foreground">-</span>

    <!-- Date To -->
    <Popover>
      <PopoverTrigger as-child>
        <Button
          variant="field"
          :class="cn(
            compact ? 'h-8 w-[140px] text-xs' : 'h-10 w-[180px]',
            'justify-start text-left font-normal',
            !dateToValue && 'text-muted-foreground',
          )"
        >
          <CalendarIcon :class="compact ? 'mr-2 h-3.5 w-3.5' : 'mr-2 h-4 w-4'" />
          {{ dateToValue ? formatDate(dateToValue) : (field.labelTo || field.placeholder || $t('nadota.common.to')) }}
        </Button>
      </PopoverTrigger>
      <PopoverContent class="w-auto p-0">
        <Calendar
          v-model="dateToValue"
          :min-value="field.minDate"
          :max-value="field.maxDate"
          initial-focus
        />
      </PopoverContent>
    </Popover>
  </div>
</template>
