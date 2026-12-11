<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Label } from '@/modules/nadota/ui/label'
import { Switch } from '@/modules/nadota/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/modules/nadota/ui/toggle-group'
import { Button } from '@/modules/nadota/ui/button'
import { cn } from '@/modules/nadota/utils/cn'
import type { BooleanFilterFieldConfig } from '../../types'
import { useFilterLabel } from '../../composables/useFilterLabel'

interface Props {
  field: BooleanFilterFieldConfig
  modelValue?: boolean | null
  compact?: boolean
  showLabel?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  compact: false,
  showLabel: true
})

const emit = defineEmits<{
  'update:modelValue': [value: boolean | null | undefined]
}>()

const translatedLabel = useFilterLabel(() => props.field.label)

const { t } = useI18n()

const labelTrue = useFilterLabel(() => props.field.labelTrue || t('nadota.yes'))
const labelFalse = useFilterLabel(() => props.field.labelFalse || t('nadota.no'))
const labelAll = useFilterLabel(() => props.field.labelAll || t('nadota.common.all'))
const variant = computed(() => props.field.variant || 'segmented')

// For switch variant
const switchValue = computed({
  get: () => props.modelValue === true,
  set: (value: boolean) => {
    emit('update:modelValue', value)
  }
})

// For segmented/buttons variant
const segmentedValue = computed({
  get: () => {
    if (props.modelValue === null || props.modelValue === undefined) return 'all'
    return props.modelValue ? 'true' : 'false'
  },
  set: (value: string) => {
    if (value === 'all') {
      emit('update:modelValue', props.field.allowNull ? null : undefined)
    } else {
      emit('update:modelValue', value === 'true')
    }
  }
})

// For buttons variant
const handleButtonClick = (value: boolean | null) => {
  if (value === null) {
    emit('update:modelValue', props.field.allowNull ? null : undefined)
  } else {
    emit('update:modelValue', value)
  }
}

const isActive = (value: boolean | null): boolean => {
  if (value === null) {
    return props.modelValue === null || props.modelValue === undefined
  }
  return props.modelValue === value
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

    <!-- Switch Variant -->
    <div v-if="variant === 'switch'" class="flex items-center gap-3">
      <span :class="cn('text-sm', !switchValue && 'font-medium')">{{ labelFalse }}</span>
      <Switch
        :id="field.key"
        v-model:checked="switchValue"
        :disabled="field.disabled"
      />
      <span :class="cn('text-sm', switchValue && 'font-medium')">{{ labelTrue }}</span>
    </div>

    <!-- Segmented Variant -->
    <div v-else-if="variant === 'segmented'">
      <ToggleGroup
        type="single"
        :model-value="segmentedValue"
        @update:model-value="segmentedValue = $event || segmentedValue"
        :disabled="field.disabled"
        class="justify-start"
      >
        <ToggleGroupItem
          v-if="field.allowNull"
          value="all"
          :aria-label="labelAll"
          :class="compact ? 'h-7 px-3 text-xs' : 'h-8 px-4'"
        >
          {{ labelAll }}
        </ToggleGroupItem>
        <ToggleGroupItem
          value="true"
          :aria-label="labelTrue"
          :class="compact ? 'h-7 px-3 text-xs' : 'h-8 px-4'"
        >
          {{ labelTrue }}
        </ToggleGroupItem>
        <ToggleGroupItem
          value="false"
          :aria-label="labelFalse"
          :class="compact ? 'h-7 px-3 text-xs' : 'h-8 px-4'"
        >
          {{ labelFalse }}
        </ToggleGroupItem>
      </ToggleGroup>
    </div>

    <!-- Buttons Variant -->
    <div v-else-if="variant === 'buttons'" class="flex gap-2">
      <Button
        v-if="field.allowNull"
        type="button"
        :variant="isActive(null) ? 'default' : 'outline'"
        :size="compact ? 'sm' : 'default'"
        :disabled="field.disabled"
        @click="handleButtonClick(null)"
        :class="compact ? 'text-xs' : ''"
      >
        {{ labelAll }}
      </Button>
      <Button
        type="button"
        :variant="isActive(true) ? 'default' : 'outline'"
        :size="compact ? 'sm' : 'default'"
        :disabled="field.disabled"
        @click="handleButtonClick(true)"
        :class="compact ? 'text-xs' : ''"
      >
        {{ labelTrue }}
      </Button>
      <Button
        type="button"
        :variant="isActive(false) ? 'default' : 'outline'"
        :size="compact ? 'sm' : 'default'"
        :disabled="field.disabled"
        @click="handleButtonClick(false)"
        :class="compact ? 'text-xs' : ''"
      >
        {{ labelFalse }}
      </Button>
    </div>
  </div>
</template>
