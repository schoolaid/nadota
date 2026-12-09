<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/modules/nadota/ui/button'
import { Label } from '@/modules/nadota/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/modules/nadota/ui/popover'
import { ScrollArea } from '@/modules/nadota/ui/scroll-area'
import { Clock, X } from 'lucide-vue-next'
import { cn } from '@/modules/nadota/utils/cn'
import type { TimeFilterFieldConfig } from '../../types'
import { useFilterLabel } from '../../composables/useFilterLabel'
import { formatTimeValue, parseTimeValue } from '../../utils/timeValue'

/** Filtro de una hora (`HH:mm`, 24 h): columna de horas y columna de minutos. */
interface Props {
  field: TimeFilterFieldConfig
  modelValue?: string | null
  compact?: boolean
  showLabel?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: null,
  compact: false,
  showLabel: true,
})

const emit = defineEmits<{
  'update:modelValue': [value: string | undefined]
}>()

const { t } = useI18n()
const translatedLabel = useFilterLabel(() => props.field.label)

const open = ref(false)
const hours = ref<number | null>(null)
const minutes = ref<number | null>(null)

watch(
  () => props.modelValue,
  (value) => {
    const parsed = parseTimeValue(value)
    hours.value = parsed?.hours ?? null
    minutes.value = parsed?.minutes ?? null
  },
  { immediate: true },
)

const displayValue = computed(() => formatTimeValue(hours.value, minutes.value))

function updateModel() {
  emit('update:modelValue', formatTimeValue(hours.value, minutes.value) ?? undefined)
}

function selectHour(h: number) {
  hours.value = h
  if (minutes.value === null) minutes.value = 0
  updateModel()
}

function selectMinute(m: number) {
  if (hours.value === null) hours.value = 0
  minutes.value = m
  updateModel()
}

function clearValue(event?: Event) {
  event?.stopPropagation()
  hours.value = null
  minutes.value = null
  emit('update:modelValue', undefined)
  open.value = false
}

const minuteStep = computed(() => {
  const step = props.field.step
  return typeof step === 'number' && step > 0 && step <= 60 ? step : 1
})

const hourOptions = Array.from({ length: 24 }, (_, i) => i)
const minuteOptions = computed(() => Array.from({ length: Math.ceil(60 / minuteStep.value) }, (_, i) => i * minuteStep.value))

const pad = (n: number) => String(n).padStart(2, '0')
</script>

<template>
  <div class="space-y-2">
    <div v-if="showLabel" class="flex items-center justify-between">
      <Label :for="field.key" class="text-xs">
        {{ translatedLabel }}
        <span v-if="field.required" class="text-destructive">*</span>
      </Label>
    </div>

    <div class="group relative">
      <Popover v-model:open="open">
        <PopoverTrigger as-child>
          <Button
            :id="field.key"
            variant="field"
            role="combobox"
            :aria-expanded="open"
            :disabled="field.disabled"
            :class="
              cn(
                'w-full justify-start font-normal',
                compact ? 'h-8 text-xs' : 'h-9',
                !displayValue && 'text-muted-foreground',
                displayValue && 'pr-8',
              )
            "
          >
            <Clock class="mr-2 h-3.5 w-3.5 shrink-0 text-muted-foreground/50 transition-colors group-hover:text-primary" />
            <span :class="displayValue ? 'tabular-nums' : ''">
              {{ displayValue || field.placeholder || t('nadota.selectTime') }}
            </span>
          </Button>
        </PopoverTrigger>
        <PopoverContent class="w-auto p-0" align="start">
          <div class="flex divide-x">
            <div class="flex flex-col">
              <div class="border-b bg-muted/30 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                {{ t('nadota.nadotaHour') }}
              </div>
              <ScrollArea class="h-48 w-16">
                <div class="p-1">
                  <button
                    v-for="h in hourOptions"
                    :key="h"
                    type="button"
                    :aria-pressed="hours === h"
                    :class="cn('w-full rounded px-2 py-1 text-sm transition-colors', hours === h ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')"
                    @click="selectHour(h)"
                  >
                    {{ pad(h) }}
                  </button>
                </div>
              </ScrollArea>
            </div>
            <div class="flex flex-col">
              <div class="border-b bg-muted/30 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                {{ t('nadota.nadotaMinute') }}
              </div>
              <ScrollArea class="h-48 w-16">
                <div class="p-1">
                  <button
                    v-for="m in minuteOptions"
                    :key="m"
                    type="button"
                    :aria-pressed="minutes === m"
                    :class="cn('w-full rounded px-2 py-1 text-sm transition-colors', minutes === m ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')"
                    @click="selectMinute(m)"
                  >
                    {{ pad(m) }}
                  </button>
                </div>
              </ScrollArea>
            </div>
          </div>
        </PopoverContent>
      </Popover>

      <button
        v-if="displayValue && field.clearable !== false"
        type="button"
        :aria-label="t('nadota.common.clear')"
        class="absolute right-2 top-1/2 z-10 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground/50 transition-all hover:bg-destructive/10 hover:text-destructive"
        @click="clearValue"
      >
        <X class="h-3.5 w-3.5" />
      </button>
    </div>
  </div>
</template>
