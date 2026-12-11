<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Input } from '@/modules/nadota/ui/input'
import { Label } from '@/modules/nadota/ui/label'
import { X } from 'lucide-vue-next'
import type { NumberRangeFilterFieldConfig } from '../../types'
import { useFilterLabel } from '../../composables/useFilterLabel'

interface Props {
  field: NumberRangeFilterFieldConfig
  valueFrom?: number
  valueTo?: number
  compact?: boolean
  showLabel?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  compact: false,
  showLabel: true
})

const emit = defineEmits<{
  'update:valueFrom': [value: number | undefined]
  'update:valueTo': [value: number | undefined]
}>()

const { t } = useI18n()

const internalValueFrom = computed({
  get: () => props.valueFrom,
  set: (value: number | string | undefined) => {
    if (value === '' || value === undefined) {
      emit('update:valueFrom', undefined)
      return
    }
    const numValue = typeof value === 'string' ? parseFloat(value) : value
    emit('update:valueFrom', isNaN(numValue) ? undefined : numValue)
  }
})

const internalValueTo = computed({
  get: () => props.valueTo,
  set: (value: number | string | undefined) => {
    if (value === '' || value === undefined) {
      emit('update:valueTo', undefined)
      return
    }
    const numValue = typeof value === 'string' ? parseFloat(value) : value
    emit('update:valueTo', isNaN(numValue) ? undefined : numValue)
  }
})

const clearAll = () => {
  emit('update:valueFrom', undefined)
  emit('update:valueTo', undefined)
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
        v-if="field.clearable && (internalValueFrom !== undefined || internalValueTo !== undefined)"
        type="button"
        @click="clearAll"
        class="text-xs text-muted-foreground hover:text-foreground"
      >
        {{ $t('nadota.common.clear') }}
      </button>
    </div>

    <div class="flex items-center gap-2">
      <!-- Desde -->
      <div class="flex-1 relative">
        <Input
          v-model.number="internalValueFrom"
          type="number"
          :placeholder="labelFrom"
          :disabled="field.disabled"
          :min="field.min"
          :max="field.max"
          :step="field.step"
          :class="compact ? 'h-8 text-xs' : ''"
        />
      </div>

      <span class="text-muted-foreground text-sm">-</span>

      <!-- Hasta -->
      <div class="flex-1 relative">
        <Input
          v-model.number="internalValueTo"
          type="number"
          :placeholder="labelTo"
          :disabled="field.disabled"
          :min="field.min"
          :max="field.max"
          :step="field.step"
          :class="compact ? 'h-8 text-xs' : ''"
        />
      </div>
    </div>
  </div>
</template>
