<script setup lang="ts">
import { computed } from 'vue'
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
import type { TimeRangeFilterFieldConfig } from '../../types'
import { useFilterLabel } from '../../composables/useFilterLabel'

interface Props {
  field: TimeRangeFilterFieldConfig
  timeFrom?: string
  timeTo?: string
  compact?: boolean
  showLabel?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  compact: false,
  showLabel: true
})

const emit = defineEmits<{
  'update:timeFrom': [value: string | undefined]
  'update:timeTo': [value: string | undefined]
}>()

const { t } = useI18n()

// Generate time options
const timeOptions = computed(() => {
  const step = props.field.step || 30 // Default 30 min intervals
  const format = props.field.format || '24h'
  const options: Array<{ value: string; label: string }> = []

  for (let hour = 0; hour < 24; hour++) {
    for (let minute = 0; minute < 60; minute += step) {
      const value = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`

      let label: string
      if (format === '12h') {
        const period = hour >= 12 ? 'PM' : 'AM'
        const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour
        label = `${displayHour}:${String(minute).padStart(2, '0')} ${period}`
      } else {
        label = value
      }

      options.push({ value, label })
    }
  }

  return options
})

const internalTimeFrom = computed({
  get: () => props.timeFrom,
  set: (value: string | undefined) => {
    emit('update:timeFrom', value || undefined)
  }
})

const internalTimeTo = computed({
  get: () => props.timeTo,
  set: (value: string | undefined) => {
    emit('update:timeTo', value || undefined)
  }
})

const clearAll = () => {
  emit('update:timeFrom', undefined)
  emit('update:timeTo', undefined)
}

const labelFrom = computed(() => props.field.labelFrom || t('nadota.common.from'))
const labelTo = computed(() => props.field.labelTo || t('nadota.common.to'))

const translatedLabel = useFilterLabel(() => props.field.label)
</script>

<template>
  <div class="space-y-2">
    <div v-if="showLabel" class="flex items-center justify-between">
      <Label class="text-xs">
        {{ translatedLabel }}
        <span v-if="field.required" class="text-destructive">*</span>
      </Label>
      <button
        v-if="field.clearable && (internalTimeFrom || internalTimeTo)"
        type="button"
        @click="clearAll"
        class="text-xs text-muted-foreground hover:text-foreground"
      >
        {{ $t('nadota.common.clear') }}
      </button>
    </div>

    <div class="flex items-center gap-2">
      <!-- Time From -->
      <div class="flex-1">
        <Select
          :model-value="internalTimeFrom"
          @update:model-value="internalTimeFrom = $event"
          :disabled="field.disabled"
        >
          <SelectTrigger :class="compact ? 'h-8 text-xs' : ''">
            <SelectValue :placeholder="labelFrom" />
          </SelectTrigger>
          <SelectContent class="max-h-[200px]">
            <SelectItem
              v-for="option in timeOptions"
              :key="option.value"
              :value="option.value"
            >
              {{ option.label }}
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      <span class="text-muted-foreground text-sm">-</span>

      <!-- Time To -->
      <div class="flex-1">
        <Select
          :model-value="internalTimeTo"
          @update:model-value="internalTimeTo = $event"
          :disabled="field.disabled"
        >
          <SelectTrigger :class="compact ? 'h-8 text-xs' : ''">
            <SelectValue :placeholder="labelTo" />
          </SelectTrigger>
          <SelectContent class="max-h-[200px]">
            <SelectItem
              v-for="option in timeOptions"
              :key="option.value"
              :value="option.value"
            >
              {{ option.label }}
            </SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  </div>
</template>
