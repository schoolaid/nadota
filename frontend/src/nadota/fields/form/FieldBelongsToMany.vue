<script setup lang="ts">
import { computed, ref, watch, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { SelectAsync } from '@/modules/nadota/ui/select-async'
import { Button } from '@/modules/nadota/ui/button'
import { X, GripVertical } from 'lucide-vue-next'
import type { FieldConfig } from '../../types/FieldConfig'
import { useFieldLoader } from '../../hooks/useFieldLoader'
import { FieldMode } from '../../types/FieldType'
import { FieldType } from '../../types/FieldType'
import { resolveFieldType } from '../../utils/resolveFieldType'
import { useControlAttrs } from '../../composables/useControlAttrs'

// `id`/`aria-*` de FormControl van al buscador, no al div: así la etiqueta lo enfoca (ver useControlAttrs)
defineOptions({ inheritAttrs: false })
const { rootAttrs, controlAttrs } = useControlAttrs()

interface PivotField {
  key: string
  label: string
  type: FieldType | string
  placeholder?: string
  required?: boolean
  defaultValue?: unknown
  disabled?: boolean
  readonly?: boolean
  options?: Array<{ value: unknown; label: string }>
  optionsUrl?: string
  helpText?: string
  componentProps?: Record<string, unknown>
}

interface SelectedItem {
  id: string | number
  label: string
  pivot?: Record<string, unknown>
}

interface Props {
  field: FieldConfig
  modelValue?: SelectedItem[]
  placeholder?: string
  disabled?: boolean
  /**
   * Params extra para la petición de opciones (`scope[<field>]` de `scopedBy()`)
   */
  optionsParams?: Record<string, unknown>
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => [],
  disabled: false
})

const emit = defineEmits<{
  'update:modelValue': [value: SelectedItem[]]
  blur: []
  focus: []
}>()

const { t, te } = useI18n()

// Field loader for dynamic pivot field components
const { loadField, preloadFields } = useFieldLoader({ defaultMode: FieldMode.FORM })

// Local state for items - separate from modelValue to avoid reactivity issues
const localItems = ref<SelectedItem[]>([])

// Flag to prevent watch from triggering during our own updates
const isInternalUpdate = ref(false)

// Sync from props to local state (only when not updating internally)
watch(
  () => props.modelValue,
  (newValue) => {
    if (isInternalUpdate.value) {
      isInternalUpdate.value = false
      return
    }
    if (newValue && Array.isArray(newValue)) {
      localItems.value = newValue.map(item => ({ ...item }))
    }
  },
  { immediate: true }
)

// Helper to update items and emit
const updateItems = (items: SelectedItem[]) => {
  isInternalUpdate.value = true
  localItems.value = items
  emit('update:modelValue', items)
}

// Get options URL
const optionsUrl = computed(() => {
  return props.field.componentProps?.urls?.options
    || props.field.componentProps?.optionsUrl
    || props.field.relation?.optionsUrl
})

// El buscador no ofrece lo que ya está en la lista: el endpoint de opciones acepta `exclude`. Va en la URL
// (y no en un filtro local) porque la URL es parte de la llave del caché de SelectAsync: al quitar un
// ítem vuelve a aparecer. Sin `resourceId`: con él el backend excluye lo vinculado en la base, y un ítem
// quitado acá (sin guardar todavía) no volvería a las opciones. La lista del form manda.
const selectOptionsUrl = computed(() => {
  const url = optionsUrl.value
  if (!url) return url
  const [path, query = ''] = url.split('?')
  const params = new URLSearchParams(query)
  params.delete('resourceId')
  if (localItems.value.length > 0) {
    params.set('exclude', localItems.value.map((item) => String(item.id)).join(','))
  }
  const search = params.toString()
  return search ? `${path}?${search}` : path
})

// Get pivot fields from config
const pivotFields = computed<PivotField[]>(() => {
  const fields = props.field.componentProps?.pivotFields || []
  return fields.map((f: any) => ({
    key: f.attribute || f.key,
    label: f.label,
    type: f.type || FieldType.TEXT,
    placeholder: f.placeholder,
    required: f.required,
    defaultValue: f.default ?? null,
    disabled: f.disabled,
    readonly: f.readonly,
    options: f.options,
    optionsUrl: f.optionsUrl,
    helpText: f.helpText,
    componentProps: f.props || f.componentProps || {}
  }))
})

/**
 * Build a FieldConfig-like object for a pivot field to pass to dynamic components
 */
// G1: `type` del API (camel, snake, kebab) → FieldType con el resolver de todas las vistas
const pivotFieldType = (pivotField: PivotField): FieldType =>
  resolveFieldType({ type: pivotField.type }, FieldMode.FORM)

const buildPivotFieldConfig = (pivotField: PivotField, currentValue: unknown): FieldConfig => {
  return {
    id: pivotField.key,
    key: pivotField.key,
    label: pivotField.label,
    type: pivotFieldType(pivotField),
    value: currentValue,
    placeholder: pivotField.placeholder,
    required: pivotField.required,
    disabled: pivotField.disabled || isDisabled.value,
    readonly: pivotField.readonly,
    options: pivotField.options,
    helpText: pivotField.helpText,
    componentProps: {
      ...pivotField.componentProps,
      optionsUrl: pivotField.optionsUrl
    }
  } as FieldConfig
}

// Check if has pivot fields
const hasPivotFields = computed(() => pivotFields.value.length > 0)

// Get static pivot defaults from props (keyed by item ID)
const pivotDefaultsStatic = computed<Record<string, Record<string, unknown>>>(() => {
  return props.field.componentProps?.pivotDefaults?.static || {}
})

// Is disabled
const isDisabled = computed(() => {
  return props.disabled || props.field.disabled || props.field.readonly
})

// Get label with translation
const getLabel = (label: string) => {
  return te(label) ? t(label) : label
}

/**
 * Get the default value for a pivot field
 * Priority:
 * 1. optionPivotDefaults[fieldKey] (from the selected option's pivotDefaults)
 * 2. pivotDefaults.static[itemId][fieldKey] (from field config)
 * 3. field.defaultValue (general default)
 * 4. '' (empty string)
 */
const getPivotDefaultValue = (
  itemId: string | number,
  fieldKey: string,
  fieldDefaultValue: unknown,
  optionPivotDefaults?: Record<string, unknown>
): unknown => {
  // 1. Check option-level pivotDefaults (from API options response)
  if (optionPivotDefaults && fieldKey in optionPivotDefaults) {
    return optionPivotDefaults[fieldKey]
  }

  // 2. Check static defaults for this specific ID
  const itemIdStr = String(itemId)
  const staticDefaults = pivotDefaultsStatic.value[itemIdStr]
  if (staticDefaults && fieldKey in staticDefaults) {
    return staticDefaults[fieldKey]
  }

  // 3. Use field default value or empty string
  return fieldDefaultValue ?? ''
}

// Handle adding a new item
const handleAddItem = (id: string | number, label: string, optionPivotDefaults?: Record<string, unknown>) => {
  // Check if already exists
  if (localItems.value.some(item => item.id === id)) {
    return
  }

  const newItem: SelectedItem = {
    id,
    label,
    pivot: {}
  }

  // Initialize pivot fields with default values
  // Priority: option pivotDefaults > static defaults for this ID > field default > empty string
  for (const field of pivotFields.value) {
    newItem.pivot![field.key] = getPivotDefaultValue(id, field.key, field.defaultValue, optionPivotDefaults)
  }

  updateItems([...localItems.value, newItem])
}

// Handle removing an item
const handleRemoveItem = (id: string | number) => {
  updateItems(localItems.value.filter(item => item.id !== id))
}

// Handle pivot field change - updates only the pivot data within an item
const handlePivotChange = (itemId: string | number, pivotKey: string, value: unknown) => {
  const updatedItems = localItems.value.map(item => {
    if (item.id === itemId) {
      return {
        ...item,
        pivot: {
          ...item.pivot,
          [pivotKey]: value
        }
      }
    }
    return item
  })
  updateItems(updatedItems)
}

// Initialize from field value (initial data from API). `once: true` evita que
// un field.value recreado luego del montaje (ej. refetch del resource) pise
// items que el usuario ya haya agregado/quitado.
watch(
  () => props.field.value,
  (newValue) => {
    if (newValue && localItems.value.length === 0) {
      // El value puede venir como array directo o como { data: [...], meta: {...} }
      let rawItems: any[] = []
      if (Array.isArray(newValue)) {
        rawItems = newValue
      } else if (typeof newValue === 'object' && Array.isArray((newValue as any).data)) {
        // Formato paginado: { data: [...], meta: {...} }
        rawItems = (newValue as any).data
      }

      if (rawItems.length > 0) {
        const items = rawItems.map((item: any) => ({
          id: item.id || item.key || item.value,
          label: item.label || item.name || String(item.id || item.key || item.value),
          pivot: item.pivot || {}
        }))
        updateItems(items)
      }
    }
  },
  { immediate: true, once: true }
)

// Pre-cargar los componentes de los pivot fields al montar para evitar pérdida de focus
onMounted(async () => {
  if (pivotFields.value.length > 0) {
    const fieldTypes = pivotFields.value.map(f => f.type as FieldType)
    const uniqueTypes = [...new Set(fieldTypes)]
    await preloadFields(uniqueTypes, FieldMode.FORM)
  }
})
</script>

<template>
  <div class="w-full space-y-2" v-bind="rootAttrs">
    <!-- Select to add items (at top) -->
    <SelectAsync
      v-if="optionsUrl && !isDisabled"
      v-bind="controlAttrs"
      :key="localItems.length"
      :model-value="null"
      :options-url="selectOptionsUrl"
      :options-params="optionsParams"
      :placeholder="placeholder || t('nadota.addItem')"
      :search-placeholder="t('nadota.searchOption')"
      :no-data-text="t('nadota.noDataFound')"
      :loading-text="t('nadota.loadingOptions')"
      :min-search-length="0"
      @select="(item) => item && handleAddItem(item.value, String(item.label), item.raw?.pivotDefaults)"
    />

    <!-- Selected items list -->
    <div v-if="localItems.length > 0" class="space-y-1">
      <div
        v-for="item in localItems"
        :key="item.id"
        class="flex items-center gap-1.5 px-2 py-1 bg-secondary/30 border border-border/30 rounded"
      >
        <!-- Drag handle (for future reordering) -->
        <GripVertical class="h-3.5 w-3.5 text-muted-foreground/40 cursor-grab shrink-0" />

        <!-- Item label -->
        <span class="text-sm truncate flex-1">{{ item.label }}</span>

        <!-- Pivot fields inline -->
        <template v-if="hasPivotFields">
          <div
            v-for="pivotField in pivotFields"
            :key="pivotField.key"
            class="flex items-center gap-1 shrink-0"
          >
            <component
              :is="loadField(pivotFieldType(pivotField))"
              :field="buildPivotFieldConfig(pivotField, item.pivot?.[pivotField.key])"
              :model-value="item.pivot?.[pivotField.key] ?? null"
              :placeholder="pivotField.placeholder ? getLabel(pivotField.placeholder) : ''"
              :disabled="isDisabled || pivotField.disabled"
              class="w-24"
              @update:model-value="handlePivotChange(item.id, pivotField.key, $event)"
            />
          </div>
        </template>

        <!-- Remove button. `type="button"`: sin él es el primer botón de envío del form, y un Enter en
             cualquier input "lo clickeaba" (envío implícito) y quitaba el primer ítem sin avisar. -->
        <Button
          v-if="!isDisabled"
          type="button"
          :aria-label="t('nadota.common.removeItem', { label: item.label })"
          variant="ghost"
          size="icon"
          class="h-5 w-5 text-muted-foreground/50 hover:text-destructive shrink-0"
          @click="handleRemoveItem(item.id)"
        >
          <X class="h-3 w-3" />
        </Button>
      </div>
    </div>

    <!-- No URL configured -->
    <div v-if="!optionsUrl" class="text-sm text-muted-foreground">
      {{ t('nadota.noUrlConfigured') }}
    </div>
  </div>
</template>
