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
import { X } from 'lucide-vue-next'
import type { FieldConfig } from '../../types/FieldConfig'
import { useControlAttrs } from '../../composables/useControlAttrs'

// G6: `id`/`aria-*` de FormControl al trigger (la etiqueta apuntaba a nada); class/style a la raíz.
defineOptions({ inheritAttrs: false })
const { rootAttrs, controlAttrs } = useControlAttrs()

interface StatusOption {
  value: string | number
  label: string
  color?: string
}

interface Props {
  field: FieldConfig
  modelValue?: string | number | null
  placeholder?: string
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: null,
  disabled: false
})

const emit = defineEmits<{
  'update:modelValue': [value: string | number | null]
  blur: []
  focus: []
}>()

const cp = computed(() => (props.field.componentProps || {}) as Record<string, unknown>)

const statuses = computed<StatusOption[]>(() => {
  const s = cp.value.statuses
  return Array.isArray(s) ? (s as StatusOption[]) : []
})

const clearable = computed(() => cp.value.clearable === true)

const isDisabled = computed(() => props.disabled || props.field.disabled || props.field.readonly)

const value = computed({
  get: () => {
    const val = props.modelValue !== undefined ? props.modelValue : props.field.value
    return val !== null && val !== undefined ? String(val) : ''
  },
  set: (newVal: string) => {
    if (!newVal && clearable.value) {
      emit('update:modelValue', null)
      return
    }
    const match = statuses.value.find(s => String(s.value) === newVal)
    emit('update:modelValue', match ? match.value : newVal)
  }
})

const { t, te } = useI18n()

// Los labels de `statuses` son claves i18n (`translateLabels`, como en show/index): el form los
// mostraba crudos («eventResource.options.status.draft»).
function statusLabel(label: string): string {
  if (cp.value.translateLabels !== true) return label
  return te(label) ? t(label) : label
}

// El prop `placeholder` ya viene traducido por CreateFormField (ver FieldSelect).
const placeholderText = computed(() => {
  if (props.placeholder) return props.placeholder
  const key = props.field.placeholder || 'selectOption'
  return te(key) ? t(key) : key
})

const DOT_CLASSES: Record<string, string> = {
  green:  'bg-success',
  yellow: 'bg-warning/60',
  red:    'bg-destructive',
  blue:   'bg-primary',
  orange: 'bg-warning',
  purple: 'bg-info',
  gray:   'bg-muted-foreground/40',
}

function dotClass(color?: string): string {
  return DOT_CLASSES[color ?? 'gray'] ?? 'bg-muted-foreground/40'
}

// Status-4: `->clearable()` deja vaciar el estado (un SelectItem vacío no se permite, así que va un botón
// como en FieldSelect)
const canClear = computed(() => clearable.value && !isDisabled.value && value.value !== '')
const clear = () => emit('update:modelValue', null)

const selectedStatus = computed(() =>
  statuses.value.find(s => String(s.value) === value.value) ?? null
)
</script>

<template>
  <div class="relative w-full" v-bind="rootAttrs">
    <Select v-model="value" :disabled="isDisabled">
      <SelectTrigger :id="field.id" v-bind="controlAttrs" :class="['w-full', canClear && 'pr-14']">
        <SelectValue :placeholder="placeholderText">
          <div v-if="selectedStatus" class="flex items-center gap-2">
            <span
              class="h-2 w-2 rounded-full shrink-0"
              :class="dotClass(selectedStatus.color)"
            />
            <span>{{ statusLabel(selectedStatus.label) }}</span>
          </div>
        </SelectValue>
      </SelectTrigger>
      <SelectContent class="w-full max-h-[280px]">
        <SelectItem
          v-for="status in statuses"
          :key="String(status.value)"
          :value="String(status.value)"
          class="cursor-pointer"
        >
          <div class="flex items-center gap-2">
            <span
              class="h-2 w-2 rounded-full shrink-0"
              :class="dotClass(status.color)"
            />
            <span>{{ statusLabel(status.label) }}</span>
          </div>
        </SelectItem>
      </SelectContent>
    </Select>
    <button
      v-if="canClear"
      type="button"
      class="absolute right-8 top-1/2 -translate-y-1/2 h-6 w-6 inline-flex items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground"
      :title="t('nadota.clearSelection')"
      :aria-label="t('nadota.clearSelection')"
      @click="clear"
    >
      <X class="h-3.5 w-3.5" />
    </button>
  </div>
</template>
