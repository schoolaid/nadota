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
import { Checkbox } from '@/modules/nadota/ui/checkbox'
import { Label } from '@/modules/nadota/ui/label'
import { RadioGroup, RadioGroupItem } from '@/modules/nadota/ui/radio-group'
import { ScrollArea } from '@/modules/nadota/ui/scroll-area'
import { Loader2, Download, FileSpreadsheet, FileText } from 'lucide-vue-next'

/**
 * Columna disponible para exportar
 */
export interface ExportColumn {
  key: string
  label: string
  selected?: boolean
}

/**
 * Tipo de formato de exportación
 */
export type ExportFormatType = 'csv' | 'excel' | 'pdf'

/**
 * Configuración de formato de exportación
 */
export interface ExportFormat {
  format: ExportFormatType
  extension: string
}

interface Props {
  /**
   * Si el diálogo está abierto
   */
  open: boolean

  /**
   * Columnas disponibles para exportar
   */
  columns: ExportColumn[]

  /**
   * Formatos disponibles
   */
  formats: ExportFormat[]

  /**
   * Si está exportando
   */
  loading?: boolean

  /**
   * Título del diálogo
   */
  title?: string

  /**
   * Descripción del diálogo
   */
  description?: string

  /**
   * Keys de columnas seleccionadas por defecto
   * Si se especifica, tiene prioridad sobre column.selected
   */
  defaultColumns?: string[]
}

interface Emits {
  (e: 'update:open', value: boolean): void
  (e: 'export', data: { format: ExportFormatType; columns: string[] }): void
  (e: 'cancel'): void
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
})

const emit = defineEmits<Emits>()

const { t } = useI18n()

// Estado local
const selectedFormat = ref<ExportFormatType>('csv')
const selectedColumns = ref<string[]>([])

// Resetear selección cuando se abre el diálogo
watch(() => props.open, (isOpen) => {
  if (isOpen) {
    // Seleccionar formato por defecto (el primero disponible)
    const formatTypes = props.formats.map(f => f.format)
    if (props.formats.length > 0 && !formatTypes.includes(selectedFormat.value)) {
      selectedFormat.value = props.formats[0].format
    }
    // Seleccionar columnas por defecto
    if (props.defaultColumns && props.defaultColumns.length > 0) {
      // Usar defaultColumns si está definido
      selectedColumns.value = [...props.defaultColumns]
    } else {
      // Usar column.selected o seleccionar todas si no hay ninguna marcada
      const preselected = props.columns.filter(c => c.selected === true).map(c => c.key)
      selectedColumns.value = preselected.length > 0
        ? preselected
        : props.columns.map(c => c.key)
    }
  }
})

// Computed para verificar si todas las columnas están seleccionadas
const allColumnsSelected = computed(() => {
  return selectedColumns.value.length === props.columns.length
})

// Toggle selección de una columna
function toggleColumn(key: string) {
  const index = selectedColumns.value.indexOf(key)
  if (index === -1) {
    selectedColumns.value.push(key)
  } else {
    selectedColumns.value.splice(index, 1)
  }
}

// Toggle todas las columnas
function toggleAllColumns() {
  if (allColumnsSelected.value) {
    selectedColumns.value = []
  } else {
    selectedColumns.value = props.columns.map(c => c.key)
  }
}

// Verificar si una columna está seleccionada
function isColumnSelected(key: string): boolean {
  return selectedColumns.value.includes(key)
}

// Obtener icono según formato
function getFormatIcon(format: ExportFormatType) {
  switch (format) {
    case 'csv':
      return FileText
    case 'excel':
      return FileSpreadsheet
    case 'pdf':
      return FileText
    default:
      return FileText
  }
}

// Obtener label según formato
function getFormatLabel(formatConfig: ExportFormat): string {
  switch (formatConfig.format) {
    case 'csv':
      return 'CSV'
    case 'excel':
      return `Excel (.${formatConfig.extension})`
    case 'pdf':
      return 'PDF'
    default:
      return formatConfig.format.toUpperCase()
  }
}

// Manejar exportación
function handleExport() {
  if (selectedColumns.value.length === 0) return

  emit('export', {
    format: selectedFormat.value,
    columns: selectedColumns.value
  })
}

// Manejar cancelación
function handleCancel() {
  emit('update:open', false)
  emit('cancel')
}

// Computed para verificar si se puede exportar
const canExport = computed(() => {
  return selectedColumns.value.length > 0 && !props.loading
})
</script>

<template>
  <Dialog :open="open" @update:open="emit('update:open', $event)">
    <DialogContent class="sm:max-w-[500px]">
      <DialogHeader>
        <DialogTitle class="flex items-center gap-2">
          <Download class="h-5 w-5 text-primary" />
          {{ title || t('nadota.exportData') }}
        </DialogTitle>
        <DialogDescription>
          {{ description || t('nadota.exportDescription') }}
        </DialogDescription>
      </DialogHeader>

      <div class="space-y-6 py-4">
        <!-- Formato de exportación -->
        <div class="space-y-3">
          <Label class="text-sm font-medium">{{ t('nadota.format') }}</Label>
          <RadioGroup v-model="selectedFormat" class="grid grid-cols-3 gap-3">
            <div
              v-for="formatConfig in formats"
              :key="formatConfig.format"
              class="relative"
            >
              <RadioGroupItem
                :id="`format-${formatConfig.format}`"
                :value="formatConfig.format"
                class="peer sr-only"
              />
              <Label
                :for="`format-${formatConfig.format}`"
                class="flex flex-col items-center justify-center rounded-lg border-2 border-muted bg-popover p-3 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary cursor-pointer transition-colors"
              >
                <component :is="getFormatIcon(formatConfig.format)" class="h-6 w-6 mb-1.5" />
                <span class="text-xs font-medium">{{ getFormatLabel(formatConfig) }}</span>
              </Label>
            </div>
          </RadioGroup>
        </div>

        <!-- Columnas a exportar -->
        <div class="space-y-3">
          <div class="flex items-center justify-between">
            <Label class="text-sm font-medium">{{ t('nadota.columns') }}</Label>
            <Button
              variant="ghost"
              size="sm"
              class="h-7 text-xs"
              @click="toggleAllColumns"
            >
              {{ allColumnsSelected ? t('nadota.deselectAll') : t('nadota.selectAll') }}
            </Button>
          </div>

          <ScrollArea class="h-[200px] rounded-md border p-3">
            <div class="space-y-2">
              <div
                v-for="column in columns"
                :key="column.key"
                class="flex items-center space-x-3 rounded-md px-2 py-1.5 hover:bg-muted/50 transition-colors"
              >
                <Checkbox
                  :id="`column-${column.key}`"
                  :model-value="isColumnSelected(column.key)"
                  @update:model-value="toggleColumn(column.key)"
                />
                <Label
                  :for="`column-${column.key}`"
                  class="text-sm font-normal cursor-pointer flex-1"
                >
                  {{ $t(column.label) }}
                </Label>
              </div>
            </div>
          </ScrollArea>

          <p class="text-xs text-muted-foreground">
            {{ selectedColumns.length }} {{ t('nadota.of') }} {{ columns.length }} {{ t('nadota.columnsSelected') }}
          </p>
        </div>
      </div>

      <DialogFooter class="gap-2">
        <Button
          variant="outline"
          size="sm"
          :disabled="loading"
          @click="handleCancel"
        >
          {{ t('nadota.cancel') }}
        </Button>
        <Button
          size="sm"
          class="ml-2"
          :disabled="!canExport"
          @click="handleExport"
        >
          <Loader2 v-if="loading" class="h-4 w-4 mr-2 animate-spin" />
          <Download v-else class="h-4 w-4 mr-2" />
          {{ t('nadota.export') }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
