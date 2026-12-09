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
import { Badge } from '@/modules/nadota/ui/badge'
import { X, Check, ChevronsUpDown } from 'lucide-vue-next'
import { Popover, PopoverContent, PopoverTrigger } from '@/modules/nadota/ui/popover'
import { Button } from '@/modules/nadota/ui/button'
import { cn } from '@/modules/nadota/utils/cn'
import type { StatusFilterFieldConfig, StatusOption } from '../../types'
import { useFilterLabel, useFilterOptions, useFilterPlaceholder } from '../../composables/useFilterLabel'
import { useI18n } from 'vue-i18n'

interface Props {
  field: StatusFilterFieldConfig
  modelValue?: string | number | (string | number)[]
  compact?: boolean
  showLabel?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  compact: false,
  showLabel: true
})

const emit = defineEmits<{
  'update:modelValue': [value: string | number | (string | number)[] | undefined]
}>()

const translatedLabel = useFilterLabel(() => props.field.label)
const translatedPlaceholder = useFilterPlaceholder(() => props.field.placeholder)
const translatedOptions = useFilterOptions<StatusOption>(() => props.field.options)

// Color variants mapping
const colorVariants: Record<string, string> = {
  success: 'bg-success/10 text-success-ink',
  warning: 'bg-warning/10 text-warning-ink',
  error: 'bg-destructive/10 text-destructive-ink',
  info: 'bg-info/10 text-info-ink',
  default: 'bg-muted text-muted-foreground',
  secondary: 'bg-secondary text-secondary-foreground'
}

const dotColorVariants: Record<string, string> = {
  success: 'bg-success',
  warning: 'bg-warning',
  error: 'bg-destructive',
  info: 'bg-info',
  default: 'bg-muted-foreground',
  secondary: 'bg-secondary-foreground'
}

const getOption = (value: string | number): StatusOption | undefined => {
  return translatedOptions.value.find(opt => opt.value === value || String(opt.value) === String(value))
}

// Single select mode
const singleValue = computed({
  get: () => {
    if (props.field.multiple) return undefined
    return props.modelValue !== undefined ? String(props.modelValue) : undefined
  },
  set: (value: string | undefined) => {
    if (!value) {
      emit('update:modelValue', undefined)
      return
    }
    const option = props.field.options.find(opt => String(opt.value) === value)
    emit('update:modelValue', option?.value)
  }
})

// Multiple select mode
const multipleValue = computed({
  get: () => {
    if (!props.field.multiple) return []
    if (!props.modelValue) return []
    return Array.isArray(props.modelValue) ? props.modelValue : [props.modelValue]
  },
  set: (values: (string | number)[]) => {
    emit('update:modelValue', values.length > 0 ? values : undefined)
  }
})

const toggleOption = (optionValue: string | number) => {
  if (!props.field.multiple) return

  const current = [...multipleValue.value]
  const index = current.findIndex(v => String(v) === String(optionValue))

  if (index > -1) {
    current.splice(index, 1)
  } else {
    current.push(optionValue)
  }

  multipleValue.value = current
}

const isSelected = (value: string | number): boolean => {
  if (props.field.multiple) {
    return multipleValue.value.some(v => String(v) === String(value))
  }
  return String(props.modelValue) === String(value)
}

const clearValue = () => {
  emit('update:modelValue', undefined)
}

const selectedLabels = computed(() => {
  if (props.field.multiple) {
    return multipleValue.value
      .map(v => getOption(v)?.label)
      .filter(Boolean)
      .join(', ')
  }
  const option = getOption(props.modelValue as string | number)
  return option?.label
})

/**
 * Opciones válidas (reka-ui no permite valores vacíos, null o undefined)
 */
const validOptions = computed(() => {
  return translatedOptions.value.filter(opt => opt.value !== null && opt.value !== undefined && opt.value !== '')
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

    <!-- Single Select Mode -->
    <div v-if="!field.multiple" class="relative">
      <Select
        :model-value="singleValue"
        @update:model-value="singleValue = $event"
        :disabled="field.disabled"
      >
        <SelectTrigger :class="compact ? 'h-8 text-xs' : ''">
          <SelectValue :placeholder="translatedPlaceholder || $t('nadota.selectStatus')">
            <template v-if="singleValue">
              <div class="flex items-center gap-2">
                <span
                  v-if="getOption(singleValue)?.dot"
                  :class="cn('w-2 h-2 rounded-full', dotColorVariants[getOption(singleValue)?.color || 'default'])"
                />
                <Badge
                  v-else
                  :class="cn('text-xs', colorVariants[getOption(singleValue)?.color || 'default'])"
                >
                  {{ getOption(singleValue)?.label }}
                </Badge>
              </div>
            </template>
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem
            v-for="option in validOptions"
            :key="option.value"
            :value="String(option.value)"
            :disabled="option.disabled"
          >
            <div class="flex items-center gap-2">
              <span
                v-if="option.dot"
                :class="cn('w-2 h-2 rounded-full', dotColorVariants[option.color])"
              />
              <Badge
                v-else
                :class="cn('text-xs', colorVariants[option.color])"
              >
                {{ option.label }}
              </Badge>
            </div>
          </SelectItem>
        </SelectContent>
      </Select>
      <button
        v-if="field.clearable && singleValue"
        type="button"
        @click="clearValue"
        class="absolute right-8 top-1/2 -translate-y-1/2 h-6 w-6 inline-flex items-center justify-center rounded-md hover:bg-accent hover:text-accent-foreground z-10"
        :title="$t('nadota.common.clear')"
      >
        <X class="h-3 w-3" />
      </button>
    </div>

    <!-- Multiple Select Mode -->
    <div v-else class="relative">
      <Popover>
        <PopoverTrigger as-child>
          <Button
            variant="field"
            role="combobox"
            :disabled="field.disabled"
            :class="cn(
              compact ? 'h-8 text-xs w-full' : 'w-full h-10',
              'justify-between font-normal'
            )"
          >
            <span class="truncate" :class="multipleValue.length === 0 ? 'text-muted-foreground' : ''">
              {{
                multipleValue.length > 0
                  ? `${multipleValue.length} ${$t('nadota.common.selected')}`
                  : (translatedPlaceholder || $t('nadota.selectStatuses'))
              }}
            </span>
            <ChevronsUpDown :class="compact ? 'ml-2 h-3.5 w-3.5 shrink-0' : 'ml-2 h-4 w-4 shrink-0 opacity-50'" />
          </Button>
        </PopoverTrigger>
        <PopoverContent class="w-[var(--reka-popover-trigger-width)] p-0" align="start">
          <div class="max-h-[300px] overflow-y-auto p-1">
            <div
              v-for="option in validOptions"
              :key="option.value"
              @click="() => !option.disabled && toggleOption(option.value)"
              :class="cn(
                'relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none',
                'hover:bg-accent hover:text-accent-foreground',
                option.disabled && 'pointer-events-none opacity-50'
              )"
            >
              <div
                :class="cn(
                  'mr-2 flex h-4 w-4 items-center justify-center rounded-sm border border-primary',
                  isSelected(option.value)
                    ? 'bg-primary text-primary-foreground'
                    : 'opacity-50'
                )"
              >
                <Check
                  v-if="isSelected(option.value)"
                  class="h-3 w-3"
                />
              </div>
              <div class="flex items-center gap-2">
                <span
                  v-if="option.dot"
                  :class="cn('w-2 h-2 rounded-full', dotColorVariants[option.color])"
                />
                <Badge
                  v-else
                  :class="cn('text-xs', colorVariants[option.color])"
                >
                  {{ option.label }}
                </Badge>
              </div>
            </div>
          </div>
        </PopoverContent>
      </Popover>
      <button
        v-if="field.clearable && multipleValue.length > 0"
        type="button"
        @click="clearValue"
        class="absolute right-8 top-1/2 -translate-y-1/2 h-6 w-6 inline-flex items-center justify-center rounded-md hover:bg-accent hover:text-accent-foreground z-10"
        :title="$t('nadota.common.clear')"
      >
        <X class="h-3 w-3" />
      </button>
    </div>
  </div>
</template>
