<script setup lang="ts">
import { computed } from 'vue'
import { Button } from '@/modules/nadota/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/modules/nadota/ui/popover'
import { Calendar } from '@/modules/nadota/ui/calendar'
import { Label } from '@/modules/nadota/ui/label'
import { CalendarIcon } from 'lucide-vue-next'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import type { DateValue } from '@internationalized/date'
import { parseDate, getLocalTimeZone, toCalendarDate } from '@internationalized/date'
import type { DateFilterFieldConfig } from '../../types'
import { useFilterLabel } from '../../composables/useFilterLabel'

interface Props {
  field: DateFilterFieldConfig
  modelValue?: DateValue | string
  compact?: boolean
  showLabel?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  compact: false,
  showLabel: true
})

const emit = defineEmits<{
  'update:modelValue': [value: DateValue | string | undefined]
}>()

const translatedLabel = useFilterLabel(() => props.field.label)

const internalValue = computed({
  get: () => {
    if (!props.modelValue) return undefined
    
    // Si es string (ISO), convertir a DateValue
    if (typeof props.modelValue === 'string') {
      try {
        return parseDate(props.modelValue.split('T')[0])
      } catch {
        return undefined
      }
    }
    
    return props.modelValue
  },
  set: (value: DateValue | undefined) => {
    if (!value) {
      emit('update:modelValue', undefined)
      return
    }
    
    // Si outputFormat es 'iso', convertir a string ISO
    if (props.field.outputFormat === 'iso') {
      const date = value.toDate(getLocalTimeZone())
      emit('update:modelValue', date.toISOString().split('T')[0])
    } else {
      emit('update:modelValue', value)
    }
  }
})

const formatDate = (dateValue: DateValue) => {
  const date = dateValue.toDate(getLocalTimeZone())
  return format(date, 'PPP', { locale: es })
}
</script>

<template>
  <div class="space-y-2">
    <Label
      v-if="showLabel"
      :for="field.key"
      class="text-xs"
    >
      {{ translatedLabel }}
      <span v-if="field.required" class="text-destructive">*</span>
    </Label>

    <Popover>
      <PopoverTrigger as-child>
        <Button
          variant="field"
          :class="[
            compact ? 'h-8 text-xs w-full' : 'w-full',
            'justify-start text-left font-normal',
            !internalValue && 'text-muted-foreground',
          ]"
        >
          <CalendarIcon :class="compact ? 'mr-2 h-3.5 w-3.5' : 'mr-2 h-4 w-4'" />
          {{ internalValue ? formatDate(internalValue) : field.placeholder || $t('nadota.common.selectDate') }}
        </Button>
      </PopoverTrigger>
      <PopoverContent class="w-auto p-0">
        <Calendar v-model="internalValue" initial-focus />
      </PopoverContent>
    </Popover>
  </div>
</template>

