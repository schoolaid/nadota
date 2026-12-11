<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/modules/nadota/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/modules/nadota/ui/popover'
import { Calendar } from '@/modules/nadota/ui/calendar'
import { CalendarIcon } from 'lucide-vue-next'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import { cn } from '@/modules/nadota/utils/cn'
import type { FieldConfig } from '../../types/FieldConfig'
import { useControlAttrs } from '../../composables/useControlAttrs'
import { toCalendarDate } from '../../utils/wallDateTime'

// `id`/`aria-*` de FormControl van al botón que abre el calendario (ver useControlAttrs)
defineOptions({ inheritAttrs: false })
const { controlAttrs } = useControlAttrs()

interface Props {
  field: FieldConfig
  modelValue?: string | null
  placeholder?: string
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: null,
  disabled: false
})

const emit = defineEmits<{
  'update:modelValue': [value: string | null]
  blur: []
  focus: []
}>()

const { t } = useI18n()

const open = ref(false)
const selectedDate = ref<Date | undefined>(undefined)

const initializeDate = () => {
  const val = props.modelValue || props.field.value
  if (!val) {
    selectedDate.value = undefined
    return
  }

  try {
    if (typeof val === 'string') {
      selectedDate.value = parseISO(val)
    } else {
      selectedDate.value = new Date(val as string | number)
    }
  } catch {
    selectedDate.value = undefined
  }
}

watch(() => [props.modelValue, props.field.value], initializeDate, { immediate: true })

const updateModelValue = (date: Date | undefined) => {
  selectedDate.value = date

  if (!date) {
    emit('update:modelValue', null)
    return
  }

  emit('update:modelValue', format(date, 'yyyy-MM-dd'))
}

const displayValue = computed(() => {
  if (!selectedDate.value) return ''

  try {
    return format(selectedDate.value, 'dd/MM/yyyy', { locale: es })
  } catch {
    return ''
  }
})

const handleDateSelect = (date: unknown) => {
  let actualDate: Date | undefined

  if (!date) {
    actualDate = undefined
  } else if (date instanceof Date) {
    actualDate = date
  } else if (typeof date === 'object' && date !== null && 'toDate' in date && typeof (date as { toDate: () => Date }).toDate === 'function') {
    actualDate = (date as { toDate: () => Date }).toDate()
  } else {
    try {
      actualDate = new Date(date as string | number)
    } catch {
      actualDate = undefined
    }
  }

  updateModelValue(actualDate)
  open.value = false
}

const handleClear = () => {
  updateModelValue(undefined)
}

// El calendario abre en el mes de la fecha elegida y la marca (antes abría en el mes actual)
const calendarValue = computed(() => toCalendarDate(selectedDate.value))

const isDisabled = computed(() => {
  return props.disabled || props.field.disabled || props.field.readonly
})
</script>

<template>
  <Popover v-model:open="open">
    <PopoverTrigger as-child>
      <Button
        :id="field.id"
        v-bind="controlAttrs"
        variant="field"
        :class="cn(
          'w-full justify-start text-left font-normal',
          'dark:bg-background',
          !displayValue && 'text-muted-foreground'
        )"
        :disabled="isDisabled"
      >
        <CalendarIcon class="mr-2 h-4 w-4" />
        {{ displayValue || placeholder || t('nadota.common.selectDate') }}
      </Button>
    </PopoverTrigger>
    <PopoverContent class="w-auto p-0" align="start">
      <Calendar
        :model-value="calendarValue"
        :default-placeholder="calendarValue"
        prevent-deselect
        @update:model-value="handleDateSelect"
        :disabled="isDisabled"
        layout="month-and-year"
        locale="es"
        initial-focus
      />

      <div class="flex gap-2 p-3 border-t">
        <Button
          variant="outline"
          size="sm"
          class="flex-1"
          @click="handleClear"
          :disabled="!selectedDate"
        >
          {{ t('nadota.common.clear') }}
        </Button>
      </div>
    </PopoverContent>
  </Popover>
</template>
