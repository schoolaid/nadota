<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Label } from '@/modules/nadota/ui/label'
import { ToggleGroup, ToggleGroupItem } from '@/modules/nadota/ui/toggle-group'
import { X } from 'lucide-vue-next'
import { cn } from '@/modules/nadota/utils/cn'
import type { WeekDayFilterFieldConfig, WeekDayValue } from '../../types'
import { useFilterLabel } from '../../composables/useFilterLabel'

interface Props {
  field: WeekDayFilterFieldConfig
  modelValue?: WeekDayValue | WeekDayValue[] | string | string[]
  compact?: boolean
  showLabel?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  compact: false,
  showLabel: true
})

const emit = defineEmits<{
  'update:modelValue': [value: WeekDayValue | WeekDayValue[] | string | string[] | undefined]
}>()

const translatedLabel = useFilterLabel(() => props.field.label)

const { t } = useI18n()

// Week days configuration
interface WeekDay {
  number: WeekDayValue     // 0-6 (Sunday=0)
  iso: number              // 1-7 (Monday=1)
  short: string            // 'mon', 'tue', etc.
  long: string             // 'monday', 'tuesday', etc.
  label: string            // label
  shortLabel: string       // short label
}

const weekDays = computed<WeekDay[]>(() => [
  { number: 0, iso: 7, short: 'sun', long: 'sunday', label: t('nadota.sunday'), shortLabel: t('nadota.sun') },
  { number: 1, iso: 1, short: 'mon', long: 'monday', label: t('nadota.monday'), shortLabel: t('nadota.mon') },
  { number: 2, iso: 2, short: 'tue', long: 'tuesday', label: t('nadota.tuesday'), shortLabel: t('nadota.tue') },
  { number: 3, iso: 3, short: 'wed', long: 'wednesday', label: t('nadota.wednesday'), shortLabel: t('nadota.wed') },
  { number: 4, iso: 4, short: 'thu', long: 'thursday', label: t('nadota.thursday'), shortLabel: t('nadota.thu') },
  { number: 5, iso: 5, short: 'fri', long: 'friday', label: t('nadota.friday'), shortLabel: t('nadota.fri') },
  { number: 6, iso: 6, short: 'sat', long: 'saturday', label: t('nadota.saturday'), shortLabel: t('nadota.sat') }
])

// Get ordered days based on weekStartsOn
const orderedDays = computed(() => {
  const startDay = props.field.weekStartsOn ?? 1 // Default Monday
  if (startDay === 0) {
    return weekDays // Sunday first
  }
  // Monday first
  return [...weekDays.value.slice(1), weekDays.value[0]]
})

// Convert value to internal format (always use number 0-6 internally)
const toInternalValue = (value: any): WeekDayValue | undefined => {
  if (value === undefined || value === null) return undefined

  const format = props.field.outputFormat || 'number'

  if (typeof value === 'number') {
    if (format === 'iso') {
      // Convert ISO (1-7) to number (0-6)
      return (value === 7 ? 0 : value) as WeekDayValue
    }
    return value as WeekDayValue
  }

  if (typeof value === 'string') {
    const day = weekDays.value.find(d => d.short === value || d.long === value)
    return day?.number
  }

  return undefined
}

// Convert internal value to output format
const toOutputValue = (internalValue: WeekDayValue): string | number => {
  const format = props.field.outputFormat || 'number'
  const day = weekDays.value.find(d => d.number === internalValue)

  if (!day) return internalValue

  switch (format) {
    case 'iso':
      return day.iso
    case 'short':
      return day.short
    case 'long':
      return day.long
    case 'number':
    default:
      return day.number
  }
}

// Single select value
const singleValue = computed({
  get: () => {
    if (props.field.multiple) return undefined
    const internal = toInternalValue(props.modelValue)
    return internal !== undefined ? String(internal) : undefined
  },
  set: (value: string | undefined) => {
    if (!value) {
      emit('update:modelValue', undefined)
      return
    }
    const internalValue = parseInt(value, 10) as WeekDayValue
    emit('update:modelValue', toOutputValue(internalValue) as any)
  }
})

// Multiple select value
const multipleValue = computed({
  get: () => {
    if (!props.field.multiple) return []
    if (!props.modelValue) return []

    const values = Array.isArray(props.modelValue) ? props.modelValue : [props.modelValue]
    return values.map(v => {
      const internal = toInternalValue(v)
      return internal !== undefined ? String(internal) : ''
    }).filter(Boolean)
  },
  set: (values: string[]) => {
    if (values.length === 0) {
      emit('update:modelValue', undefined)
      return
    }

    const outputValues = values.map(v => {
      const internalValue = parseInt(v, 10) as WeekDayValue
      return toOutputValue(internalValue)
    })

    emit('update:modelValue', outputValues as any)
  }
})

const clearValue = () => {
  emit('update:modelValue', undefined)
}

const hasValue = computed(() => {
  if (props.field.multiple) {
    return multipleValue.value.length > 0
  }
  return singleValue.value !== undefined
})
</script>

<template>
  <div class="space-y-2">
    <div v-if="showLabel" class="flex items-center justify-between">
      <Label class="text-xs">
        {{ translatedLabel }}
        <span v-if="field.required" class="text-destructive">*</span>
      </Label>
      <button
        v-if="field.clearable && hasValue"
        type="button"
        @click="clearValue"
        class="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
      >
        <X class="h-3 w-3" />
        {{ $t('nadota.common.clear') }}
      </button>
    </div>

    <!-- Toggle Group -->
    <ToggleGroup
      :type="field.multiple ? 'multiple' : 'single'"
      :model-value="field.multiple ? multipleValue : singleValue"
      @update:model-value="field.multiple ? (multipleValue = $event as string[]) : (singleValue = $event as string)"
      :disabled="field.disabled"
      class="justify-start flex-wrap"
    >
      <ToggleGroupItem
        v-for="day in orderedDays"
        :key="day.number"
        :value="String(day.number)"
        :aria-label="day.label"
        :class="cn(
          compact ? 'h-7 w-10 text-xs' : 'h-8 w-12',
          'font-medium'
        )"
      >
        {{ day.shortLabel }}
      </ToggleGroupItem>
    </ToggleGroup>
  </div>
</template>
