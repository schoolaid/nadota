<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Input } from '@/modules/nadota/ui/input'
import { Label } from '@/modules/nadota/ui/label'
import { Button } from '@/modules/nadota/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/modules/nadota/ui/popover'
import { Calendar } from '@/modules/nadota/ui/calendar'
import { CalendarIcon } from 'lucide-vue-next'
import { format } from 'date-fns'
import { fromZonedTime, toZonedTime } from 'date-fns-tz'
import { es } from 'date-fns/locale'
import { cn } from '@/modules/nadota/utils/cn'
import { FieldType } from '../../types/FieldType'
import type { FieldConfig } from '../../types/FieldConfig'
import { useControlAttrs } from '../../composables/useControlAttrs'

// `id`/`aria-*` de FormControl van al botón que abre el calendario (ver useControlAttrs)
defineOptions({ inheritAttrs: false })
const { rootAttrs, controlAttrs } = useControlAttrs()
import { useNadotaDates } from '@/modules/nadota/composables/utilities/useNadotaDates'
import { parseWallDateTime, toCalendarDate, wallTimeToUtcIso } from '../../utils/wallDateTime'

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
const tzStore = useNadotaDates()

const open = ref(false)

const fieldType = computed(() => {
  if (props.field.type === FieldType.DATE) return 'date'
  if (props.field.type === FieldType.TIME) return 'time'
  return 'datetime'
})

const selectedDate = ref<Date | undefined>(undefined)

// selectedDate es siempre el instante real. El backend manda la hora de pared sin zona: se lee en la
// zona del tenant (ver parseWallDateTime), no en la del browser.
function parseDateValue(val: unknown): Date | undefined {
  if (!val) return undefined
  if (typeof val === 'number') return new Date(val)
  return parseWallDateTime(val, tzStore.timezone)
}

// Semilla inicial desde modelValue o field.value (una sola vez). Después,
// selectedDate sigue solo a modelValue: si no, un Clear (que emite null)
// hacía que este watcher recayera en field.value y "revivía" la fecha vieja
// aunque el modelValue real ya fuera null.
watch(
  () => props.modelValue ?? props.field.value,
  (val) => { selectedDate.value = parseDateValue(val) },
  { immediate: true, once: true },
)

watch(
  () => props.modelValue,
  (val) => { selectedDate.value = parseDateValue(val) },
)

// `date`: sus getters locales son la hora de pared elegida en la zona del tenant.
const updateModelValue = (date: Date | undefined) => {
  selectedDate.value = date ? fromZonedTime(date, tzStore.timezone) : undefined

  if (!date) {
    emit('update:modelValue', null)
    return
  }

  let formatted: string
  if (fieldType.value === 'date') {
    formatted = format(date, 'yyyy-MM-dd')
  } else if (fieldType.value === 'time') {
    formatted = format(date, 'HH:mm:ss')
  } else {
    // La hora de pared elegida en la zona del market, enviada como ISO en UTC (decisión de Edwin,
    // nadota-unificar): el backend la lleva a su zona al guardar (FLD-021). Mostrar y filtrar
    // siguen en la zona del market.
    formatted = wallTimeToUtcIso(date, tzStore.timezone)
  }

  emit('update:modelValue', formatted)
}

const timeValue = computed({
  get: () => {
    if (fieldType.value === 'time') {
      const val = props.modelValue || props.field.value
      return (val as string) || ''
    }
    if (selectedDate.value) {
      return format(toZonedTime(selectedDate.value, tzStore.timezone), 'HH:mm')
    }
    return ''
  },
  set: (time: string) => {
    if (fieldType.value === 'time') {
      // El input nativo solo entrega "HH:mm" (sin segundos); el backend
      // espera 'H:i:s', así que se completan los segundos en 0 al emitir.
      emit('update:modelValue', time ? `${time}:00` : time)
      return
    }

    if (selectedDate.value && time) {
      const [hours, minutes] = time.split(':').map(Number)
      // Y-M-D tal como se ven en la timezone del tenant (no la del browser),
      // para no cruzar el límite del día si difieren; updateModelValue trata
      // los getters locales del Date resultante como la hora de pared deseada.
      const zonedDay = toZonedTime(selectedDate.value, tzStore.timezone)
      const newDate = new Date(
        zonedDay.getFullYear(), zonedDay.getMonth(), zonedDay.getDate(),
        hours, minutes, 0, 0,
      )
      updateModelValue(newDate)
    }
  }
})

const displayValue = computed(() => {
  if (!selectedDate.value) return ''

  try {
    // selectedDate es el instante real (parseWallDateTime). Mostrarlo en la
    // timezone del tenant, no en la del browser (mismo criterio que
    // tzStore.formatDateTime en el resto de la app).
    const zoned = toZonedTime(selectedDate.value, tzStore.timezone)
    if (fieldType.value === 'date') {
      return format(zoned, 'dd/MM/yyyy', { locale: es })
    } else if (fieldType.value === 'time') {
      return timeValue.value
    } else {
      return format(zoned, 'dd/MM/yyyy HH:mm', { locale: es })
    }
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

  if (fieldType.value === 'datetime' && actualDate) {
    const currentTime = timeValue.value
    if (currentTime) {
      const [hours = 0, minutes = 0] = currentTime.split(':').map(Number)
      actualDate.setHours(hours, minutes, 0, 0)
    }
  }

  updateModelValue(actualDate)

  if (fieldType.value === 'date') {
    open.value = false
  }
}

const handleClear = () => {
  updateModelValue(undefined)
}

// El calendario abre en el mes de la fecha elegida y la marca (antes abría en el mes actual)
const calendarValue = computed(() => toCalendarDate(selectedDate.value ? toZonedTime(selectedDate.value, tzStore.timezone) : undefined))

const isDisabled = computed(() => {
  return props.disabled || props.field.disabled || props.field.readonly
})
</script>

<template>
  <div v-bind="rootAttrs">
    <!-- Date/DateTime picker -->
    <div v-if="fieldType !== 'time'" class="flex gap-2">
      <Popover v-model:open="open">
        <PopoverTrigger as-child>
          <Button
            :id="field.id"
            v-bind="controlAttrs"
            variant="field"
            :class="cn(
              'flex-1 justify-start text-left font-normal',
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

          <!-- Time input for datetime fields -->
          <div v-if="fieldType === 'datetime'" class="p-3 border-t">
            <div class="flex items-center gap-2">
              <Label for="time-input" class="text-sm">{{ t('nadota.time') }}:</Label>
              <Input
                id="time-input"
                type="time"
                v-model="timeValue"
                class="flex-1"
                :disabled="isDisabled"
              />
            </div>
          </div>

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
            <Button
              v-if="fieldType === 'datetime'"
              size="sm"
              class="flex-1"
              @click="open = false"
            >
              {{ t('nadota.done') }}
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </div>

    <!-- Time only picker -->
    <Input
      v-else
      :id="field.id"
      type="time"
      v-model="timeValue"
      :placeholder="placeholder || field.placeholder || 'HH:MM'"
      :disabled="isDisabled"
      :required="field.required"
      @blur="emit('blur')"
      @focus="emit('focus')"
    />
  </div>
</template>
