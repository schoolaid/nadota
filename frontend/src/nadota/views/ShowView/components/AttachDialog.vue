<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/modules/nadota/ui/dialog'
import { Button } from '@/modules/nadota/ui/button'
import { Label } from '@/modules/nadota/ui/label'
import { SelectAsyncMultiple } from '@/modules/nadota/ui/select-async'
import { Loader2, Plus } from 'lucide-vue-next'
import type { AttachmentUrls, PivotDataInput } from '@/modules/nadota/types/AttachmentTypes'
import type { PivotFieldConfig } from '@/modules/nadota/types/ShowViewConfig'
import { useFieldLoader } from '@/modules/nadota/hooks/useFieldLoader'
import { FieldMode, FieldType } from '@/modules/nadota/types/FieldType'
import { resolveFieldType } from '@/modules/nadota/utils/resolveFieldType'
import type { FieldConfig } from '@/modules/nadota/types/FieldConfig'

interface Props {
  /**
   * Si el dialog está abierto
   */
  open: boolean

  /**
   * URLs para las operaciones de attachment
   */
  urls: AttachmentUrls

  /**
   * Key del campo de relación
   */
  fieldKey: string

  /**
   * ID del recurso padre
   */
  parentId: string | number

  /**
   * Nombre del recurso padre
   */
  parentResource?: string

  /**
   * Título del dialog
   */
  title?: string

  /**
   * Descripción del dialog
   */
  description?: string

  /**
   * Campos pivot para el formulario
   */
  pivotFields?: PivotFieldConfig[]

  /**
   * Si está ejecutando el attach
   */
  loading?: boolean
}

interface Emits {
  (e: 'update:open', value: boolean): void
  (e: 'attach', items: (number | string)[], pivot?: PivotDataInput): void
  (e: 'cancel'): void
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
})

const emit = defineEmits<Emits>()

const { t, te } = useI18n()

// Field loader for dynamic pivot field components
const { loadField, preloadFields } = useFieldLoader({ defaultMode: FieldMode.FORM })

// Tipo para las opciones seleccionadas (del SelectAsyncMultiple)
interface SelectedOption {
  value: string | number
  label: string | number
  raw?: {
    pivotDefaults?: Record<string, unknown>
    [key: string]: unknown
  }
}

// Estado local
const selectedItems = ref<(string | number)[]>([])
const pivotData = ref<Record<string, unknown>>({})
const previousSelectedCount = ref(0)

// URL para el SelectAsyncMultiple
// Prioridad: attachable > options (attachable es más específico para obtener items disponibles)
const optionsUrl = computed(() => {
  return props.urls.attachable || props.urls.options || ''
})

/**
 * Obtiene el tipo de campo desde PivotFieldConfig
 * Prioridad: type > component (sin prefijo 'Field')
 */
// G1: el resolver de todas las vistas (antes `FieldText` → 'text' a mano, y `type` sin normalizar)
function getPivotFieldType(field: PivotFieldConfig): FieldType {
  return resolveFieldType({ type: field.type, component: field.component }, FieldMode.FORM)
}

// Reset al abrir el dialog
watch(() => props.open, async (isOpen) => {
  if (isOpen) {
    selectedItems.value = []
    pivotData.value = {}
    previousSelectedCount.value = 0

    // Inicializar pivot data con valores por defecto
    if (props.pivotFields) {
      // Pre-cargar los componentes de los pivot fields para evitar pérdida de focus
      const fieldTypes = props.pivotFields.map(f => getPivotFieldType(f))
      const uniqueTypes = [...new Set(fieldTypes)]
      await preloadFields(uniqueTypes, FieldMode.FORM)

      for (const field of props.pivotFields) {
        // Usar defaultValue si está disponible, o '' como fallback
        const defaultValue = (field.props?.default ?? field.props?.defaultValue) ?? ''
        pivotData.value[field.key] = defaultValue
      }
    }
  }
})

// Tiene pivot fields
const hasPivotFields = computed(() => props.pivotFields && props.pivotFields.length > 0)

// Puede confirmar (tiene items seleccionados)
const canConfirm = computed(() => selectedItems.value.length > 0)

// Obtener label traducido
function getLabel(label: string): string {
  return te(label) ? t(label) : label
}

/**
 * Construye la configuración del campo para componentes dinámicos
 */
function buildPivotFieldConfig(field: PivotFieldConfig, currentValue: unknown): FieldConfig {
  const fieldType = getPivotFieldType(field)

  return {
    id: field.key,
    key: field.key,
    label: field.label,
    type: fieldType,
    value: currentValue,
    placeholder: field.props?.placeholder as string | undefined,
    required: field.props?.required as boolean | undefined,
    disabled: false,
    readonly: false,
    options: field.props?.options as Array<{ value: unknown; label: string }> | undefined,
    helpText: field.props?.helpText as string | undefined,
    componentProps: {
      ...field.props,
      optionsUrl: field.props?.optionsUrl,
    }
  } as FieldConfig
}

// Manejar cambio de pivot field
function handlePivotChange(key: string, value: unknown) {
  pivotData.value[key] = value
}

/**
 * Manejar selección de items
 * Cuando se añade un nuevo item, aplicar sus pivotDefaults si existen
 */
function handleSelectChange(items: SelectedOption[]) {
  // Detectar si se añadió un nuevo item (comparando con el count anterior)
  if (items.length > previousSelectedCount.value) {
    // Se añadió un item - obtener el último añadido
    const newItem = items[items.length - 1]

    // Si el nuevo item tiene pivotDefaults, aplicarlos
    if (newItem?.raw?.pivotDefaults && props.pivotFields) {
      const pivotDefaults = newItem.raw.pivotDefaults

      for (const field of props.pivotFields) {
        // Solo aplicar si el campo existe en pivotDefaults
        if (field.key in pivotDefaults) {
          pivotData.value[field.key] = pivotDefaults[field.key]
        }
      }
    }
  }

  // Actualizar el contador
  previousSelectedCount.value = items.length
}

// Confirmar attach
function handleConfirm() {
  // Una ventana, una acción: cerrándose sigue a la vista 200 ms, y ahí ya no confirma nada.
  if (!props.open || props.loading) return
  const items = [...selectedItems.value]

  // Si hay pivot fields, enviar pivot data
  if (hasPivotFields.value && Object.keys(pivotData.value).length > 0) {
    // Limpiar valores vacíos
    const cleanPivot: Record<string, unknown> = {}
    for (const [key, val] of Object.entries(pivotData.value)) {
      if (val !== '' && val !== null && val !== undefined) {
        cleanPivot[key] = val
      }
    }

    emit('attach', items, Object.keys(cleanPivot).length > 0 ? cleanPivot : undefined)
  } else {
    emit('attach', items)
  }
}

// Cancelar
function handleCancel() {
  emit('update:open', false)
  emit('cancel')
}
</script>

<template>
  <Dialog :open="open" @update:open="emit('update:open', $event)">
    <DialogContent class="sm:max-w-[500px]">
      <DialogHeader>
        <DialogTitle>{{ title || t('nadota.addElements') }}</DialogTitle>
        <DialogDescription>{{ description || t('nadota.selectElementsToAdd') }}</DialogDescription>
      </DialogHeader>

      <div class="flex flex-col gap-4 py-4">
        <!-- SelectAsyncMultiple para selección -->
        <div class="space-y-2">
          <Label class="text-xs">{{ t('nadota.nadotaElements') }}</Label>
          <SelectAsyncMultiple
            v-if="optionsUrl"
            v-model="selectedItems"
            :options-url="optionsUrl"
            :placeholder="t('nadota.nadotaSelectElements')"
            :search-placeholder="t('nadota.common.search')"
            :no-data-text="t('nadota.nadotaNoElementsAvailable')"
            :loading-text="t('nadota.nadotaLoading')"
            :clearable="true"
            :preload="open"
            @select="handleSelectChange"
          />
          <p v-else class="text-sm text-muted-foreground">
            {{ t('nadota.nadotaNoUrlConfigured') }}
          </p>
        </div>

        <!-- Pivot Fields -->
        <div v-if="hasPivotFields && selectedItems.length > 0" class="space-y-3 p-3 bg-secondary/20 rounded-md">
          <p class="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            {{ t('nadota.nadotaAdditionalData') }}
          </p>
          <div
            v-for="field in pivotFields"
            :key="field.key"
            class="space-y-1.5"
          >
            <Label :for="`pivot-${field.key}`" class="text-sm">
              {{ getLabel(field.label) }}
              <span v-if="field.props?.required" class="text-destructive">*</span>
            </Label>
            <component
              :is="loadField(getPivotFieldType(field))"
              :field="buildPivotFieldConfig(field, pivotData[field.key])"
              :model-value="pivotData[field.key] ?? null"
              :placeholder="field.props?.placeholder ? getLabel(field.props.placeholder as string) : ''"
              :disabled="false"
              @update:model-value="handlePivotChange(field.key, $event)"
            />
          </div>
        </div>
      </div>

      <DialogFooter>
        <Button
          variant="outline"
          :disabled="loading"
          @click="handleCancel"
        >
          {{ t('nadota.common.cancel') }}
        </Button>
        <Button
          :disabled="!canConfirm || loading || !open"
          @click="handleConfirm"
        >
          <Loader2 v-if="loading" class="h-4 w-4 mr-2 animate-spin" />
          <Plus v-else class="h-4 w-4 mr-2" />
          {{ t('nadota.common.add') }} {{ selectedItems.length > 0 ? `(${selectedItems.length})` : '' }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
