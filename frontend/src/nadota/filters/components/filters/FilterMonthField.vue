<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/modules/nadota/ui/select'
import { Label } from '@/modules/nadota/ui/label'
import { X } from 'lucide-vue-next'
import type { MonthFilterFieldConfig } from '../../types'
import { useFilterLabel } from '../../composables/useFilterLabel'

interface Props {
  field: MonthFilterFieldConfig
  modelValue?: number | string
  compact?: boolean
  showLabel?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  compact: false,
  showLabel: true
})

const emit = defineEmits<{
  'update:modelValue': [value: number | string | undefined]
}>()

const translatedLabel = useFilterLabel(() => props.field.label)

const { t } = useI18n()

const currentYear = new Date().getFullYear()

// Months list
const months = computed(() => [
  { value: 1, label: t('nadota.january') },
  { value: 2, label: t('nadota.february') },
  { value: 3, label: t('nadota.march') },
  { value: 4, label: t('nadota.april') },
  { value: 5, label: t('nadota.may') },
  { value: 6, label: t('nadota.june') },
  { value: 7, label: t('nadota.july') },
  { value: 8, label: t('nadota.august') },
  { value: 9, label: t('nadota.september') },
  { value: 10, label: t('nadota.october') },
  { value: 11, label: t('nadota.november') },
  { value: 12, label: t('nadota.december') }
])

// Year selector (only if showYear is true)
const selectedYear = ref(props.field.defaultYear || currentYear)

// Generate years for selector
const years = computed(() => {
  const yearsList: number[] = []
  for (let year = currentYear + 2; year >= currentYear - 10; year--) {
    yearsList.push(year)
  }
  return yearsList
})

// Parse current value
const parseValue = (value: number | string | undefined): { month: number | undefined; year: number } => {
  if (value === undefined || value === null) {
    return { month: undefined, year: selectedYear.value }
  }

  const strValue = String(value)

  // Format YYYY-MM
  if (strValue.includes('-')) {
    const [year, month] = strValue.split('-').map(Number)
    return { month, year }
  }

  // Format MM or number
  const numValue = Number(value)
  if (numValue >= 1 && numValue <= 12) {
    return { month: numValue, year: selectedYear.value }
  }

  return { month: undefined, year: selectedYear.value }
}

const internalMonth = computed({
  get: () => {
    const { month } = parseValue(props.modelValue)
    return month !== undefined ? String(month) : undefined
  },
  set: (value: string | undefined) => {
    if (!value) {
      emit('update:modelValue', undefined)
      return
    }

    const monthNum = parseInt(value, 10)
    emitFormattedValue(monthNum, selectedYear.value)
  }
})

const internalYear = computed({
  get: () => {
    if (props.modelValue && String(props.modelValue).includes('-')) {
      const { year } = parseValue(props.modelValue)
      return String(year)
    }
    return String(selectedYear.value)
  },
  set: (value: string | undefined) => {
    const year = value ? parseInt(value, 10) : currentYear
    selectedYear.value = year

    // If we have a month selected, update the value
    const { month } = parseValue(props.modelValue)
    if (month !== undefined) {
      emitFormattedValue(month, year)
    }
  }
})

const emitFormattedValue = (month: number, year: number) => {
  const outputFormat = props.field.outputFormat || 'YYYY-MM'

  switch (outputFormat) {
    case 'YYYY-MM':
      emit('update:modelValue', `${year}-${String(month).padStart(2, '0')}`)
      break
    case 'MM':
      emit('update:modelValue', String(month).padStart(2, '0'))
      break
    case 'number':
      emit('update:modelValue', month)
      break
    default:
      emit('update:modelValue', `${year}-${String(month).padStart(2, '0')}`)
  }
}

const clearValue = () => {
  emit('update:modelValue', undefined)
}

const getDisplayValue = computed(() => {
  if (!props.modelValue) return undefined

  const { month, year } = parseValue(props.modelValue)
  if (month === undefined) return undefined

  const monthLabel = months.value.find(m => m.value === month)?.label || ''

  if (props.field.showYear) {
    return `${monthLabel} ${year}`
  }
  return monthLabel
})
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

    <div class="flex gap-2">
      <!-- Month Selector -->
      <div class="relative flex-1">
        <Select
          :model-value="internalMonth"
          @update:model-value="internalMonth = $event"
          :disabled="field.disabled"
        >
          <SelectTrigger :class="compact ? 'h-8 text-xs' : ''">
            <SelectValue :placeholder="field.placeholder || $t('nadota.common.month')" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem
              v-for="month in months"
              :key="month.value"
              :value="String(month.value)"
            >
              {{ month.label }}
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      <!-- Year Selector (conditional) -->
      <div v-if="field.showYear" class="relative w-24">
        <Select
          :model-value="internalYear"
          @update:model-value="internalYear = $event"
          :disabled="field.disabled"
        >
          <SelectTrigger :class="compact ? 'h-8 text-xs' : ''">
            <SelectValue :placeholder="$t('nadota.common.year')" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem
              v-for="year in years"
              :key="year"
              :value="String(year)"
            >
              {{ year }}
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      <!-- Clear Button -->
      <button
        v-if="field.clearable && internalMonth"
        type="button"
        @click="clearValue"
        class="h-8 w-8 inline-flex items-center justify-center rounded-md hover:bg-accent hover:text-accent-foreground"
        :title="$t('nadota.common.clear')"
      >
        <X class="h-4 w-4" />
      </button>
    </div>
  </div>
</template>
