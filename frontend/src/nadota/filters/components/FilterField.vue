<script setup lang="ts">
import { computed, inject, watch } from 'vue'
import type { DateValue } from '@internationalized/date'
import type { FilterFieldConfig, FiltersObject, SelectOption } from '../types'
import { appendFiltersToSend, formatDateValue, formatDateTimeValue } from '../utils/filterHelpers'
import { useFilterLabel, useFilterOptions } from '../composables/useFilterLabel'
import { Input } from '@/modules/nadota/ui/input'
import { Label } from '@/modules/nadota/ui/label'
import { Button } from '@/modules/nadota/ui/button'
import { Calendar } from '@/modules/nadota/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/modules/nadota/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/modules/nadota/ui/select'
import { SelectAsync } from '@/modules/nadota/ui/select-async'
import { SelectAsyncMultiple } from '@/modules/nadota/ui/select-async'
import { ToggleGroup, ToggleGroupItem } from '@/modules/nadota/ui/toggle-group'
import {
  TagsInput,
  TagsInputItem,
  TagsInputItemDelete
} from '@/modules/nadota/ui/tags-input'
import { Checkbox } from '@/modules/nadota/ui/checkbox'
import { RadioGroup, RadioGroupItem } from '@/modules/nadota/ui/radio-group'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/modules/nadota/ui/dropdown-menu'
import { Calendar as CalendarIcon, X, Plus, ChevronsUpDown, Check } from 'lucide-vue-next'
import { cn } from '@/modules/nadota/utils/cn'

interface Props {
  field: FilterFieldConfig
  modelValue: any
  compact?: boolean
  showLabel?: boolean
  allFilters?: FiltersObject
}

const props = withDefaults(defineProps<Props>(), {
  compact: false,
  showLabel: true,
  allFilters: () => ({})
})

const emit = defineEmits<{
  'update:modelValue': [value: any]
}>()

const translatedLabel = useFilterLabel(() => props.field.label)
const translatedOptions = useFilterOptions<SelectOption>(
  () => ('options' in props.field ? (props.field.options as SelectOption[]) : [])
)

const internalValue = computed({
  get: () => props.modelValue,
  set: (value) => {
    // Formatear valor según el tipo de campo
    let formattedValue = value

    if (props.field.type === 'date' && value) {
      const format = props.field.outputFormat || 'object'
      formattedValue = formatDateValue(value, format)
    } else if (props.field.type === 'datetime' && value) {
      const format = props.field.outputFormat || 'datetime-local'
      formattedValue = formatDateTimeValue(value, format)
    }

    emit('update:modelValue', formattedValue)
  }
})

// Format DateValue to Spanish date string
const formatDate = (date: DateValue | undefined): string => {
  if (!date) return ''

  const utcDate = new Date(Date.UTC(date.year, date.month - 1, date.day))

  return new Intl.DateTimeFormat('es-ES', {
    dateStyle: 'medium',
    timeZone: 'UTC'
  }).format(utcDate)
}

// Para tags input - convertir valores a strings
const tagsValue = computed({
  get: () => {
    if (!props.modelValue) return []
    return Array.isArray(props.modelValue)
      ? props.modelValue.map(v => String(v))
      : [String(props.modelValue)]
  },
  set: (value: string[]) => {
    if (props.field.type === 'tags') {
      // Convertir strings de vuelta al tipo original si es necesario
      const options = props.field.options
      const convertedValues = value.map(v => {
        const option = options.find(opt => String(opt.value) === v)
        return option ? option.value : v
      })
      emit('update:modelValue', convertedValues)
    }
  }
})

const getTagOption = (value: string) => {
  if (props.field.type === 'tags') {
    return translatedOptions.value.find(opt => String(opt.value) === value)
  }
  return null
}

const toggleTag = (value: string | number) => {
  if (props.field.type !== 'tags') return

  const currentValue = Array.isArray(props.modelValue) ? [...props.modelValue] : []
  const index = currentValue.indexOf(value)

  if (index > -1) {
    currentValue.splice(index, 1)
  } else {
    currentValue.push(value)
  }

  emit('update:modelValue', currentValue)
}

const clearValue = () => {
  emit('update:modelValue', undefined)
}

// ============================================
// Dependency handling for cascading selects
// ============================================

// Computed URL for async selects that supports dependencies and reactive URLs
const computedOptionsUrl = computed(() => {
  if (props.field.type === 'selectAsync' || props.field.type === 'selectAsyncMultiple') {
    // Obtener la URL base (puede ser string o función)
    const baseUrl = typeof props.field.optionsUrl === 'function'
      ? props.field.optionsUrl()
      : props.field.optionsUrl

    const dependsOn = props.field.dependsOn

    // If no dependency, return base URL
    if (!dependsOn) return baseUrl

    // Get the value of the dependent field
    const dependentValue = props.allFilters[dependsOn]

    // If dependency has no value and field is not optional, return empty URL
    if (!dependentValue && !props.field.optional) {
      return ''
    }

    // If no value but optional, return base URL
    if (!dependentValue && props.field.optional) {
      return baseUrl
    }

    // Varios parámetros (`filtersToSend`), igual que FilterSelectAsyncField
    const filtersToSend = props.field.filtersToSend
    if (filtersToSend && filtersToSend.length > 0) {
      const url = appendFiltersToSend(baseUrl, filtersToSend, props.allFilters)
      if (url) return url
      return props.field.optional ? baseUrl : ''
    }

    // Build URL with filter parameter
    const filterParam = props.field.filterParam || dependsOn
    const separator = baseUrl.includes('?') ? '&' : '?'

    return `${baseUrl}${separator}${filterParam}=${dependentValue}`
  }

  return ''
})

// Check if select is disabled due to dependency
const isDisabledByDependency = computed(() => {
  if (props.field.type === 'selectAsync' || props.field.type === 'selectAsyncMultiple') {
    const dependsOn = props.field.dependsOn

    // If no dependency, not disabled
    if (!dependsOn) return false

    // If optional, never disabled by dependency
    if (props.field.optional) return false

    // Disabled if dependent field has no value
    const dependentValue = props.allFilters[dependsOn]
    return !dependentValue
  }

  return false
})

// Watch for changes in dependent field and clear current value
watch(() => {
  if (props.field.type === 'selectAsync' || props.field.type === 'selectAsyncMultiple') {
    const dependsOn = props.field.dependsOn
    if (dependsOn) {
      return props.allFilters[dependsOn]
    }
  }
  return null
}, (newValue, oldValue) => {
  // Clear current value when dependency changes (except initial load)
  if (oldValue !== undefined && newValue !== oldValue && props.modelValue) {
    emit('update:modelValue', undefined)
  }
})
</script>

<template>
  <div :class="cn('space-y-2', field.class)">
    <!-- Label -->
    <Label
      v-if="showLabel && field.type !== 'checkbox' && field.type !== 'tags'"
      :for="field.key"
      class="text-xs"
    >
      {{ translatedLabel }}
      <span v-if="field.required" class="text-destructive">*</span>
    </Label>

    <!-- Text Input -->
    <div v-if="field.type === 'text'" class="relative">
      <Input
        :id="field.key"
        v-model="internalValue"
        type="text"
        :placeholder="field.placeholder"
        :disabled="field.disabled"
        :maxlength="field.maxLength"
        :class="compact ? 'h-8 text-xs' : ''"
      />
      <button
        v-if="field.clearable && internalValue"
        type="button"
        @click="clearValue"
        class="absolute right-1 top-1/2 -translate-y-1/2 h-6 w-6 inline-flex items-center justify-center rounded-md hover:bg-accent hover:text-accent-foreground"
        :title="$t('nadota.common.clear')"
      >
        <X class="h-4 w-4" />
      </button>
    </div>

    <!-- Number Input -->
    <div v-else-if="field.type === 'number'" class="relative">
      <Input
        :id="field.key"
        v-model.number="internalValue"
        type="number"
        :placeholder="field.placeholder"
        :disabled="field.disabled"
        :min="field.min"
        :max="field.max"
        :step="field.step"
        :class="compact ? 'h-8 text-xs' : ''"
      />
      <button
        v-if="field.clearable && internalValue !== undefined"
        type="button"
        @click="clearValue"
        class="absolute right-1 top-1/2 -translate-y-1/2 h-6 w-6 inline-flex items-center justify-center rounded-md hover:bg-accent hover:text-accent-foreground"
        :title="$t('nadota.common.clear')"
      >
        <X class="h-3 w-3" />
      </button>
    </div>

    <!-- SelectAsync Field -->
    <div v-else-if="field.type === 'date'">
      <Popover>
        <PopoverTrigger as-child>
          <Button
            variant="field"
            :class="cn(
              compact ? 'h-8 text-xs w-full' : 'w-full',
              'justify-start text-left font-normal',
              !internalValue && 'text-muted-foreground',
            )"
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

    <!-- DateTime Input -->
    <div v-else-if="field.type === 'datetime'" class="relative">
      <Input
        :id="field.key"
        v-model="internalValue"
        type="datetime-local"
        :disabled="field.disabled"
        :class="compact ? 'h-8 text-xs' : ''"
      />
      <button
        v-if="field.clearable && internalValue"
        type="button"
        @click="clearValue"
        class="absolute right-1 top-1/2 -translate-y-1/2 h-6 w-6 inline-flex items-center justify-center rounded-md hover:bg-accent hover:text-accent-foreground"
        :title="$t('nadota.common.clear')"
      >
        <X class="h-3 w-3" />
      </button>
    </div>

    <!-- Select Field -->
    <div v-else-if="field.type === 'select'" class="flex items-center gap-1">
      <Select
        v-model="internalValue"
        :disabled="field.disabled"
      >
        <SelectTrigger
          :class="[
            compact ? 'h-8 text-xs' : '',
          ]"
        >
          <SelectValue :placeholder="field.placeholder || $t('nadota.select')" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem
            v-for="option in translatedOptions"
            :key="option.value"
            :value="String(option.value)"
            :disabled="option.disabled"
          >
            {{ option.label }}
          </SelectItem>
        </SelectContent>
      </Select>
      <button
        v-if="field.clearable && internalValue"
        type="button"
        @click="clearValue"
        class="shrink-0 h-8 w-8 inline-flex items-center justify-center rounded-xl border border-input/60 hover:bg-accent hover:text-accent-foreground text-muted-foreground transition-colors"
        :title="$t('nadota.common.clear')"
      >
        <X class="h-3.5 w-3.5" />
      </button>
    </div>

    <!-- Select Async -->
    <SelectAsync
      v-else-if="field.type === 'selectAsync'"
      :id="field.key"
      v-model="internalValue"
      :options-url="computedOptionsUrl"
      :placeholder="field.placeholder"
      :search-placeholder="field.searchPlaceholder"
      :clearable="field.clearable"
      :disabled="field.disabled || isDisabledByDependency"
      :initial-value-id="typeof field.initialValueId === 'function' ? field.initialValueId() : field.initialValueId"
      :class="compact ? 'h-8 text-xs' : ''"
    />

    <!-- Select Multiple -->
    <div v-else-if="field.type === 'selectMultiple'" class="relative">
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
            <span class="truncate" :class="!internalValue || internalValue.length === 0 ? 'text-muted-foreground' : ''">
              {{
                internalValue && internalValue.length > 0
                  ? `${internalValue.length} seleccionado${internalValue.length > 1 ? 's' : ''}`
                  : (field.placeholder || $t('nadota.selectOptions'))
              }}
            </span>
            <ChevronsUpDown :class="compact ? 'ml-2 h-3.5 w-3.5 shrink-0' : 'ml-2 h-4 w-4 shrink-0 opacity-50'" />
          </Button>
        </PopoverTrigger>
        <!-- Ancho: crece con el contenido (las opciones llevan `truncate` y aquí las
             etiquetas suelen ser largas), nunca por debajo del campo ni por encima del
             espacio disponible en pantalla. `w-auto` es necesario para que tailwind-merge
             desaloje el `w-72` por defecto de PopoverContent. -->
        <PopoverContent
          class="w-auto min-w-[var(--reka-popover-trigger-width)] max-w-[var(--reka-popover-content-available-width)] p-0"
          align="start"
        >
          <div class="max-h-[300px] overflow-y-auto p-1">
            <div
              v-for="option in translatedOptions"
              :key="option.value"
              @click="() => {
                if (option.disabled) return
                const currentValue = Array.isArray(internalValue) ? [...internalValue] : []
                const valueStr = String(option.value)
                const index = currentValue.indexOf(valueStr)
                if (index > -1) {
                  currentValue.splice(index, 1)
                } else {
                  if (field.maxSelections && currentValue.length >= field.maxSelections) return
                  currentValue.push(valueStr)
                }
                internalValue = currentValue
              }"
              :class="cn(
                'relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none',
                'hover:bg-accent hover:text-accent-foreground',
                option.disabled && 'pointer-events-none opacity-50',
                field.maxSelections && internalValue && internalValue.length >= field.maxSelections && !internalValue.includes(String(option.value)) && 'opacity-50'
              )"
            >
              <div
                :class="cn(
                  'mr-2 flex h-4 w-4 items-center justify-center rounded-sm border border-primary',
                  internalValue && internalValue.includes(String(option.value))
                    ? 'bg-primary text-primary-foreground'
                    : 'opacity-50'
                )"
              >
                <Check
                  v-if="internalValue && internalValue.includes(String(option.value))"
                  class="h-3 w-3"
                />
              </div>
              <component v-if="option.icon" :is="option.icon" class="h-3.5 w-3.5 mr-2" />
              <span class="truncate">{{ option.label }}</span>
            </div>
          </div>
        </PopoverContent>
      </Popover>
      <button
        v-if="field.clearable && internalValue && internalValue.length > 0"
        type="button"
        @click="clearValue"
        class="absolute right-8 top-1/2 -translate-y-1/2 h-6 w-6 inline-flex items-center justify-center rounded-md hover:bg-accent hover:text-accent-foreground z-10"
        :title="$t('nadota.common.clear')"
      >
        <X class="h-3 w-3" />
      </button>
    </div>

    <!-- Select Async Multiple -->
    <SelectAsyncMultiple
      v-else-if="field.type === 'selectAsyncMultiple'"
      :id="field.key"
      v-model="internalValue"
      :options-url="computedOptionsUrl"
      :placeholder="field.placeholder"
      :search-placeholder="field.searchPlaceholder"
      :clearable="field.clearable"
      :disabled="field.disabled || isDisabledByDependency"
      :class="compact ? 'text-xs' : ''"
    />

    <!-- Toggle Group -->
    <div v-else-if="field.type === 'toggle'">
      <ToggleGroup
        v-model="internalValue"
        :type="field.multiple ? 'multiple' : 'single'"
        :disabled="field.disabled"
        :class="compact ? 'gap-1' : 'gap-2'"
      >
        <ToggleGroupItem
          v-for="option in translatedOptions"
          :key="option.value"
          :value="String(option.value)"
          :aria-label="option.label"
          :size="compact ? 'sm' : 'default'"
          :class="compact ? 'h-6 px-3 text-xs' : ''"
        >
          <component v-if="option.icon" :is="option.icon" :class="compact ? 'h-3.5 w-3.5 mr-1.5' : 'h-4 w-4 mr-2'" />
          {{ option.label }}
        </ToggleGroupItem>
      </ToggleGroup>
    </div>

    <!-- Tags Input -->
    <div v-else-if="field.type === 'tags'" class="flex items-center bg-card rounded-sm w-auto border-dashed border-1">
      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <div class="flex items-center">
            <Button
              variant="ghost"
              size="sm"
              :class="compact ? 'h-6 px-2 text-xs ml-1' : 'h-8 px-3 text-sm ml-2'"
            >
              <Plus :class="compact ? 'w-3 h-3' : 'w-4 h-4'" />
              {{ translatedLabel }}
            </Button>

            <TagsInput
              :model-value="tagsValue"
              @update:model-value="tagsValue = $event"
              :class="compact ? 'min-h-8 py-1 border-0 bg-card' : 'min-h-10 py-2 border-0 bg-card'"
              :disabled="field.disabled"
            >
              <TagsInputItem
                v-for="tag in tagsValue"
                :key="tag"
                :value="tag"
                :class="[
                  compact ? 'p-2' : 'p-3',
                  getTagOption(tag)?.color
                ]"
              >
                <component
                  v-if="getTagOption(tag)?.icon"
                  :is="getTagOption(tag)?.icon"
                  :class="compact ? 'h-3 w-3 mr-1' : 'h-3.5 w-3.5 mr-1.5'"
                />
                <div :class="compact ? 'text-xs mr-1' : 'text-sm mr-1.5'">
                  {{ getTagOption(tag)?.label }}
                </div>
                <TagsInputItemDelete />
              </TagsInputItem>
            </TagsInput>
          </div>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="start" :class="compact ? 'w-[200px] p-2' : 'w-[250px] p-3'">
          <div class="space-y-1">
            <Button
              v-for="option in translatedOptions"
              :key="option.value"
              variant="ghost"
              size="sm"
              :disabled="tagsValue.includes(String(option.value)) || field.disabled"
              :class="compact ? 'w-full justify-start h-7 text-xs' : 'w-full justify-start h-8 text-sm'"
              @click="toggleTag(option.value)"
            >
              <component v-if="option.icon" :is="option.icon" :class="compact ? 'h-3 w-3 mr-2' : 'h-3.5 w-3.5 mr-2'" />
              {{ option.label }}
            </Button>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>

    <!-- Checkbox -->
    <div v-else-if="field.type === 'checkbox'" class="flex items-center space-x-2">
      <Checkbox
        :id="field.key"
        :checked="!!internalValue"
        @update:checked="internalValue = $event"
        :disabled="field.disabled"
      />
      <Label
        :for="field.key"
        :class="compact ? 'text-xs' : 'text-sm'"
      >
        {{ translatedLabel }}
        <span v-if="field.required" class="text-destructive">*</span>
      </Label>
      <span v-if="field.description" :class="compact ? 'text-xs' : 'text-sm'" class="text-muted-foreground">
        {{ field.description }}
      </span>
    </div>

    <!-- Radio Group -->
    <div v-else-if="field.type === 'radio'" class="space-y-3">
      <Label v-if="showLabel" :class="compact ? 'text-xs' : 'text-sm'">
        {{ translatedLabel }}
        <span v-if="field.required" class="text-destructive">*</span>
      </Label>
      <RadioGroup
        v-model:model-value="internalValue"
        :disabled="field.disabled"
        :class="compact ? 'gap-2' : 'gap-3'"
      >
        <div
          v-for="option in translatedOptions"
          :key="option.value"
          class="flex items-center space-x-2"
        >
          <RadioGroupItem
            :id="`${field.key}-${option.value}`"
            :value="String(option.value)"
            :disabled="option.disabled"
          />
          <Label
            :for="`${field.key}-${option.value}`"
            :class="[
              compact ? 'text-xs' : 'text-sm',
              'cursor-pointer font-normal'
            ]"
          >
            <component v-if="option.icon" :is="option.icon" :class="compact ? 'h-3 w-3 inline mr-1' : 'h-3.5 w-3.5 inline mr-1.5'" />
            {{ option.label }}
          </Label>
        </div>
      </RadioGroup>
      <p v-if="field.description" :class="compact ? 'text-xs' : 'text-sm'" class="text-muted-foreground">
        {{ field.description }}
      </p>
    </div>

    <!-- Custom Component -->
    <component
      v-else-if="field.type === 'custom'"
      :is="field.component"
      v-model="internalValue"
      v-bind="field.props"
      :disabled="field.disabled"
    />

    <!-- Fallback -->
    <div v-else class="text-xs text-muted-foreground">
      Tipo de campo no soportado: {{ field.type }}
    </div>
  </div>
</template>
