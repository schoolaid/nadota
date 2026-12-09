<script setup lang="ts">
import { computed } from 'vue'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/modules/nadota/ui/select'
import { Label } from '@/modules/nadota/ui/label'
import { X } from 'lucide-vue-next'
import type { YearFilterFieldConfig } from '../../types'
import { useFilterLabel, useFilterPlaceholder } from '../../composables/useFilterLabel'
import { useI18n } from 'vue-i18n'

interface Props {
  field: YearFilterFieldConfig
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
const translatedPlaceholder = useFilterPlaceholder(() => props.field.placeholder)

const { t } = useI18n()

const currentYear = new Date().getFullYear()

// Computed placeholder with fallback based on format
const computedPlaceholder = computed(() => {
  if (translatedPlaceholder.value) return translatedPlaceholder.value
  return props.field.format === 'academic' ? t('nadota.academicYear') : t('nadota.selectYear')
})

// Generate years list
const years = computed(() => {
  const minYear = props.field.minYear || currentYear - 10
  const maxYear = props.field.maxYear || currentYear + 5
  const yearsList: Array<{ value: number | string; label: string }> = []

  for (let year = maxYear; year >= minYear; year--) {
    if (props.field.format === 'academic') {
      yearsList.push({
        value: `${year}-${year + 1}`,
        label: `${year}-${year + 1}`
      })
    } else {
      yearsList.push({
        value: year,
        label: String(year)
      })
    }
  }

  return yearsList
})

const internalValue = computed({
  get: () => props.modelValue !== undefined ? String(props.modelValue) : undefined,
  set: (value: string | undefined) => {
    if (!value) {
      emit('update:modelValue', undefined)
      return
    }

    // Si es formato académico, mantener como string
    if (props.field.format === 'academic') {
      emit('update:modelValue', value)
    } else {
      // Si es formato single, convertir a número
      emit('update:modelValue', parseInt(value, 10))
    }
  }
})

const clearValue = () => {
  emit('update:modelValue', undefined)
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

    <div class="relative">
      <Select
        :model-value="internalValue"
        @update:model-value="internalValue = $event"
        :disabled="field.disabled"
      >
        <SelectTrigger :class="compact ? 'h-8 text-xs' : ''">
          <SelectValue :placeholder="computedPlaceholder" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem
            v-for="year in years"
            :key="year.value"
            :value="String(year.value)"
          >
            {{ year.label }}
          </SelectItem>
        </SelectContent>
      </Select>
      <button
        v-if="field.clearable && internalValue"
        type="button"
        @click="clearValue"
        class="absolute right-8 top-1/2 -translate-y-1/2 h-6 w-6 inline-flex items-center justify-center rounded-md hover:bg-accent hover:text-accent-foreground z-10"
        :title="$t('nadota.common.clear')"
      >
        <X class="h-4 w-4" />
      </button>
    </div>
  </div>
</template>
