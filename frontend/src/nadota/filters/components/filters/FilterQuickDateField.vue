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
import { Button } from '@/modules/nadota/ui/button'
import { Calendar } from '@/modules/nadota/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/modules/nadota/ui/popover'
import { Calendar as CalendarIcon, X } from 'lucide-vue-next'
import { cn } from '@/modules/nadota/utils/cn'
import type { QuickDateFilterFieldConfig, QuickDatePreset, QuickDatePresetOption } from '../../types'
import { useFilterLabel, useFilterPlaceholder } from '../../composables/useFilterLabel'
import {
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
  subDays,
  subWeeks,
  subMonths,
  subYears,
  format
} from 'date-fns'
import { es } from 'date-fns/locale'

interface Props {
  field: QuickDateFilterFieldConfig
  modelValue?: QuickDatePreset | string
  dateFrom?: string
  dateTo?: string
  compact?: boolean
  showLabel?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  compact: false,
  showLabel: true
})

const emit = defineEmits<{
  'update:modelValue': [value: QuickDatePreset | string | undefined]
  'update:dateFrom': [value: string | undefined]
  'update:dateTo': [value: string | undefined]
}>()

const { t } = useI18n()

// Default presets
const defaultPresets = computed<QuickDatePresetOption[]>(() => [
  { label: t('nadota.common.today'), value: 'today' },
  { label: t('nadota.common.yesterday'), value: 'yesterday' },
  { label: t('nadota.thisWeek'), value: 'this_week' },
  { label: t('nadota.lastWeek'), value: 'last_week' },
  { label: t('nadota.thisMonth'), value: 'this_month' },
  { label: t('nadota.lastMonth'), value: 'last_month' },
  { label: t('nadota.last7Days'), value: 'last_7_days' },
  { label: t('nadota.last30Days'), value: 'last_30_days' },
  { label: t('nadota.thisYear'), value: 'this_year' }
])

const presets = computed(() => props.field.presets || defaultPresets.value)

// Calculate date range from preset
const getDateRange = (preset: QuickDatePreset | string): { from: string; to: string } => {
  const today = new Date()
  const formatDate = (date: Date) => format(date, 'yyyy-MM-dd')

  switch (preset) {
    case 'today':
      return { from: formatDate(startOfDay(today)), to: formatDate(endOfDay(today)) }
    case 'yesterday':
      const yesterday = subDays(today, 1)
      return { from: formatDate(startOfDay(yesterday)), to: formatDate(endOfDay(yesterday)) }
    case 'this_week':
      return {
        from: formatDate(startOfWeek(today, { weekStartsOn: 1 })),
        to: formatDate(endOfWeek(today, { weekStartsOn: 1 }))
      }
    case 'last_week':
      const lastWeek = subWeeks(today, 1)
      return {
        from: formatDate(startOfWeek(lastWeek, { weekStartsOn: 1 })),
        to: formatDate(endOfWeek(lastWeek, { weekStartsOn: 1 }))
      }
    case 'this_month':
      return { from: formatDate(startOfMonth(today)), to: formatDate(endOfMonth(today)) }
    case 'last_month':
      const lastMonth = subMonths(today, 1)
      return { from: formatDate(startOfMonth(lastMonth)), to: formatDate(endOfMonth(lastMonth)) }
    case 'last_7_days':
      return { from: formatDate(subDays(today, 6)), to: formatDate(today) }
    case 'last_30_days':
      return { from: formatDate(subDays(today, 29)), to: formatDate(today) }
    case 'last_90_days':
      return { from: formatDate(subDays(today, 89)), to: formatDate(today) }
    case 'this_year':
      return { from: formatDate(startOfYear(today)), to: formatDate(endOfYear(today)) }
    case 'last_year':
      const lastYear = subYears(today, 1)
      return { from: formatDate(startOfYear(lastYear)), to: formatDate(endOfYear(lastYear)) }
    default:
      // Check custom presets
      const customPreset = presets.value.find(p => p.value === preset && p.getRange)
      if (customPreset?.getRange) {
        return customPreset.getRange()
      }
      return { from: formatDate(today), to: formatDate(today) }
  }
}

const selectedPreset = computed({
  get: () => props.modelValue,
  set: (value: QuickDatePreset | string | undefined) => {
    emit('update:modelValue', value)
    if (value && value !== 'custom') {
      const range = getDateRange(value)
      emit('update:dateFrom', range.from)
      emit('update:dateTo', range.to)
    }
  }
})

const selectedLabel = computed(() => {
  if (!props.modelValue) return undefined
  if (props.modelValue === 'custom') {
    if (props.dateFrom && props.dateTo) {
      return `${props.dateFrom} - ${props.dateTo}`
    }
    return t('nadota.custom')
  }
  const preset = presets.value.find(p => p.value === props.modelValue)
  return preset?.label
})

const clearValue = () => {
  emit('update:modelValue', undefined)
  emit('update:dateFrom', undefined)
  emit('update:dateTo', undefined)
}

// Custom date picker
const showCustomPicker = ref(false)
const customDateFrom = ref<Date>()
const customDateTo = ref<Date>()

const applyCustomRange = () => {
  if (customDateFrom.value && customDateTo.value) {
    emit('update:modelValue', 'custom')
    emit('update:dateFrom', format(customDateFrom.value, 'yyyy-MM-dd'))
    emit('update:dateTo', format(customDateTo.value, 'yyyy-MM-dd'))
    showCustomPicker.value = false
  }
}

const translatedLabel = useFilterLabel(() => props.field.label)
const translatedPlaceholder = useFilterPlaceholder(() => props.field.placeholder)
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

    <div class="relative">
      <Select
        :model-value="selectedPreset"
        @update:model-value="selectedPreset = $event"
        :disabled="field.disabled"
      >
        <SelectTrigger :class="compact ? 'h-8 text-xs' : ''">
          <CalendarIcon :class="compact ? 'mr-2 h-3.5 w-3.5' : 'mr-2 h-4 w-4'" />
          <SelectValue :placeholder="translatedPlaceholder || $t('nadota.selectPeriod')">
            {{ selectedLabel }}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem
            v-for="preset in presets"
            :key="preset.value"
            :value="preset.value"
          >
            {{ preset.label }}
          </SelectItem>
          <SelectItem v-if="field.allowCustom" value="custom">
            Personalizado...
          </SelectItem>
        </SelectContent>
      </Select>
      <button
        v-if="field.clearable && selectedPreset"
        type="button"
        @click="clearValue"
        class="absolute right-8 top-1/2 -translate-y-1/2 h-6 w-6 inline-flex items-center justify-center rounded-md hover:bg-accent hover:text-accent-foreground z-10"
        :title="$t('nadota.common.clear')"
      >
        <X class="h-3 w-3" />
      </button>
    </div>

    <!-- Custom Date Picker Dialog -->
    <Popover v-if="field.allowCustom && selectedPreset === 'custom'" v-model:open="showCustomPicker">
      <PopoverTrigger as-child>
        <Button
          variant="outline"
          size="sm"
          class="w-full mt-2"
        >
          <CalendarIcon class="mr-2 h-4 w-4" />
          Seleccionar fechas
        </Button>
      </PopoverTrigger>
      <PopoverContent class="w-auto p-4" align="start">
        <div class="space-y-4">
          <div class="grid grid-cols-2 gap-4">
            <div>
              <Label class="text-xs mb-2 block">{{ t('nadota.common.from') }}</Label>
              <Calendar v-model="customDateFrom" />
            </div>
            <div>
              <Label class="text-xs mb-2 block">{{ t('nadota.common.to') }}</Label>
              <Calendar v-model="customDateTo" />
            </div>
          </div>
          <div class="flex justify-end gap-2">
            <Button variant="outline" size="sm" @click="showCustomPicker = false">
              {{ t('nadota.common.cancel') }}
            </Button>
            <Button size="sm" @click="applyCustomRange" :disabled="!customDateFrom || !customDateTo">
              {{ t('nadota.common.apply') }}
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  </div>
</template>
