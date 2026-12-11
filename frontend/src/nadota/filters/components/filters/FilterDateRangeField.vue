<script setup lang="ts">
import { computed } from 'vue'
import { Label } from '@/modules/nadota/ui/label'
import DateRangeField from '../DateRangeField.vue'
import type { DateRangeFilterFieldConfig } from '../../types'
import type { DateValue } from '@internationalized/date'
import { useFilterLabel } from '../../composables/useFilterLabel'

interface Props {
  field: DateRangeFilterFieldConfig
  dateFrom?: DateValue | string
  dateTo?: DateValue | string
  compact?: boolean
  showLabel?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  compact: false,
  showLabel: true
})

const emit = defineEmits<{
  'update:dateFrom': [value: DateValue | undefined]
  'update:dateTo': [value: DateValue | undefined]
}>()

const translatedLabel = useFilterLabel(() => props.field.label)
</script>

<template>
  <div class="space-y-2">
    <Label
      v-if="showLabel"
      class="text-xs"
    >
      {{ translatedLabel }}
      <span v-if="field.required" class="text-destructive">*</span>
    </Label>

    <DateRangeField
      :field="field"
      :date-from="dateFrom"
      :date-to="dateTo"
      :compact="compact"
      @update:date-from="emit('update:dateFrom', $event)"
      @update:date-to="emit('update:dateTo', $event)"
    />
  </div>
</template>

