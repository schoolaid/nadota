<!-- SelectAsyncMorph.vue -->
<script setup lang="ts">
import { ref, computed, watch, useAttrs, useId } from 'vue'
import { useVModel } from '@vueuse/core'
import type { HTMLAttributes } from 'vue'
import { cn } from '@/modules/nadota/utils/cn'
import { SelectAsync } from '@/modules/nadota/ui/components/select-async'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/modules/nadota/ui/components/select'
import { RadioGroup, RadioGroupItem } from '@/modules/nadota/ui/components/radio-group'
import { Label } from '@/modules/nadota/ui/components/label'
import { useI18n } from 'vue-i18n'

export interface MorphType {
  value: string
  label: string
  optionsUrl?: string
}

export interface MorphValue {
  type: string | null
  id: string | number | null
}

interface SelectAsyncMorphProps {
  modelValue?: MorphValue | null
  morphTypes: MorphType[]
  baseUrl?: string
  placeholder?: string
  typePlaceholder?: string
  searchPlaceholder?: string
  noDataText?: string
  loadingText?: string
  disabled?: boolean
  class?: HTMLAttributes['class']
  searchDebounce?: number
  minSearchLength?: number
  autoFetch?: boolean
  /**
   * Label inicial para mostrar cuando hay un valor seleccionado
   * pero las opciones aún no se han cargado
   */
  selectedLabel?: string
  /**
   * ID inicial para cargar el label desde la API cuando viene de prefill
   * Usado cuando hay un ID pero no hay label disponible
   */
  initialValueId?: string | number | null
  /**
   * Params extra para la petición de opciones (ej. `{ scope: { grade: 5 } }` de `scopedBy()` en
   * nadota). Si cambian, las opciones se vuelven a pedir.
   */
  optionsParams?: Record<string, unknown>
  /**
   * Permite quitar el tipo y el registro (un morph opcional). Sin esto, una vez elegido un tipo no
   * había forma de volver a «sin relación».
   */
  clearable?: boolean
}

/**
 * `id`, `name` y `aria-describedby`/`aria-invalid` (los pone `FormControl` del form) van al selector
 * de tipo —el grupo de radios o el botón del select—, que es lo primero del campo: así `<label for>`
 * deja de apuntar al div envoltorio y `aria-invalid` marca un elemento enfocable. El resto de
 * atributos sigue en la raíz, como en `SelectAsync`.
 */
defineOptions({ inheritAttrs: false })
const CONTROL_ATTRS = new Set(['id', 'name', 'aria-describedby', 'aria-invalid'])
const attrs = useAttrs()
const controlAttrs = computed(() =>
  Object.fromEntries(Object.entries(attrs).filter(([key]) => CONTROL_ATTRS.has(key))),
)
const rootAttrs = computed(() =>
  Object.fromEntries(Object.entries(attrs).filter(([key]) => !CONTROL_ATTRS.has(key))),
)

// Los ids de los radios eran `morph-type-<alias>`: dos campos con el mismo alias en una página
// chocaban y la etiqueta de uno marcaba el radio del otro.
const radioIdPrefix = `morph-type-${useId()}`

const props = withDefaults(defineProps<SelectAsyncMorphProps>(), {
  placeholder: undefined,
  typePlaceholder: undefined,
  searchPlaceholder: undefined,
  noDataText: undefined,
  loadingText: undefined,
  disabled: false,
  searchDebounce: 500,
  minSearchLength: 0,
  autoFetch: true,
  clearable: false
})

const emit = defineEmits<{
  'update:modelValue': [value: MorphValue | null]
  'change': [value: MorphValue | null]
  'typeChange': [type: string | null]
  'idChange': [id: string | number | null]
}>()

const modelValue = useVModel(props, 'modelValue', emit, {
  passive: true,
  defaultValue: { type: null, id: null }
})

const { t } = useI18n()
const resolvedTypePlaceholder = computed(() => props.typePlaceholder ?? t('nadotaUi.selectType'))

const selectedType = ref<string | null>(modelValue.value?.type || null)
const selectedId = ref<string | number | null>(modelValue.value?.id || null)

// Compute the options URL based on selected type
const optionsUrl = computed(() => {
  if (!selectedType.value) return ''

  // Find the morph type configuration
  const morphType = props.morphTypes.find(t => t.value === selectedType.value)

  // Use provided optionsUrl or construct from baseUrl
  if (morphType?.optionsUrl) {
    return morphType.optionsUrl
  }

  if (props.baseUrl) {
    // Replace {type} placeholder or append type to URL
    if (props.baseUrl.includes('{type}')) {
      return props.baseUrl.replace('{type}', selectedType.value)
    }
    // If baseUrl ends with /, don't add extra slash
    const separator = props.baseUrl.endsWith('/') ? '' : '/'
    return `${props.baseUrl}${separator}${selectedType.value}`
  }

  return ''
})

/**
 * El payload llega como `AcceptableValue` (lo que emiten el `RadioGroup` y el `Select` de reka),
 * no como `string`: además de texto puede traer número, objeto o `null` al limpiar. Los valores
 * que este componente pone en pantalla salen de `morphTypes[].value`, que es `string`, así que
 * normalizar con `String()` recupera exactamente el tipo de antes; el `null` sí hay que
 * distinguirlo, porque «sin tipo» no es lo mismo que el tipo `"null"`.
 */
const handleTypeChange = (rawValue: unknown) => {
  const value = rawValue == null || rawValue === '' ? null : String(rawValue)
  selectedType.value = value
  selectedId.value = null

  // Update model value
  modelValue.value = { type: value, id: null }
  emit('typeChange', value)
  emit('change', modelValue.value)
}

// Handle ID selection
const handleIdChange = (value: string | number | null) => {
  selectedId.value = value

  // Update model value
  modelValue.value = {
    type: selectedType.value,
    id: value
  }
  emit('idChange', value)
  emit('change', modelValue.value)
}

// Quitar tipo y registro: el form manda los dos atributos en null
const handleClear = () => {
  selectedType.value = null
  selectedId.value = null
  modelValue.value = { type: null, id: null }
  emit('typeChange', null)
  emit('idChange', null)
  emit('change', modelValue.value)
}

const canClear = computed(() => props.clearable && !props.disabled && selectedType.value !== null)

// Sync internal state with model value
watch(modelValue, (newValue) => {
  if (newValue) {
    selectedType.value = newValue.type
    selectedId.value = newValue.id
  } else {
    selectedType.value = null
    selectedId.value = null
  }
}, { immediate: true })

// Reset ID when type changes
watch(selectedType, (newType, oldType) => {
  if (newType !== oldType && oldType !== undefined) {
    selectedId.value = null
  }
})

// Determine if we should use radio buttons (3 or fewer types) or select (more than 3)
const useRadioButtons = computed(() => props.morphTypes.length <= 3)

defineExpose({
  selectedType,
  selectedId,
  optionsUrl
})
</script>

<template>
  <div v-bind="rootAttrs" :class="cn('space-y-2 w-full', props.class)">
    <!-- Type Selector: Radio buttons for 3 or fewer types -->
    <RadioGroup
      v-if="useRadioButtons"
      v-bind="controlAttrs"
      :model-value="selectedType || ''"
      @update:model-value="handleTypeChange"
      :disabled="disabled"
      class="flex flex-wrap gap-4"
    >
      <div
        v-for="morphType in morphTypes"
        :key="morphType.value"
        class="flex items-center space-x-2"
      >
        <RadioGroupItem
          :id="`${radioIdPrefix}-${morphType.value}`"
          :value="morphType.value"
        />
        <Label
          :for="`${radioIdPrefix}-${morphType.value}`"
          class="cursor-pointer font-normal"
        >
          {{ morphType.label }}
        </Label>
      </div>
    </RadioGroup>

    <!-- Type Selector: Select for more than 3 types -->
    <Select
      v-else
      :model-value="selectedType"
      @update:model-value="handleTypeChange"
      :disabled="disabled"
    >
      <SelectTrigger v-bind="controlAttrs" class="w-full">
        <SelectValue :placeholder="resolvedTypePlaceholder" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem
          v-for="morphType in morphTypes"
          :key="morphType.value"
          :value="morphType.value"
        >
          {{ morphType.label }}
        </SelectItem>
      </SelectContent>
    </Select>

    <!-- Value Selector (shown only when type is selected) -->
    <SelectAsync
      v-if="selectedType && optionsUrl"
      :model-value="selectedId"
      @update:model-value="handleIdChange"
      :options-url="optionsUrl"
      :placeholder="placeholder"
      :search-placeholder="searchPlaceholder"
      :no-data-text="noDataText"
      :loading-text="loadingText"
      :disabled="disabled"
      :search-debounce="searchDebounce"
      :min-search-length="minSearchLength"
      :auto-fetch="autoFetch"
      :selected-label="selectedLabel"
      :initial-value-id="initialValueId"
      :options-params="optionsParams"
      :clearable="clearable"
    />

    <button
      v-if="canClear"
      type="button"
      class="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
      @click="handleClear"
    >
      {{ t('nadotaUi.clearSelection') }}
    </button>

    <!-- Show message when type is selected but no URL is available -->
    <div
      v-else-if="selectedType && !optionsUrl"
      class="text-sm text-muted-foreground p-2 border border-dashed rounded-md"
    >
      {{$t('nadotaUi.noOptionsUrlConfiguredForThisType')}}
    </div>
  </div>
</template>