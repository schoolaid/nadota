<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import type { BaseFieldProps } from '@/modules/nadota'
import type { PivotDataInput } from '@/modules/nadota/types/AttachmentTypes'
import { FieldType, FieldMode } from '@/modules/nadota/types/FieldType'
import { useFieldValue } from '../../composables/useFieldValue'
import { useFieldAttachment } from '../../composables/useFieldAttachment'
import { useFieldLoader } from '../../hooks/useFieldLoader'
import AttachDialog from '@/modules/nadota/views/ShowView/components/AttachDialog.vue'
import { ExternalLink, Trash2, Check, X, ChevronRight, Plus, Loader2 } from 'lucide-vue-next'
import { Button } from '@/modules/nadota/ui/button'
import { Badge } from '@/modules/nadota/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/modules/nadota/ui/table'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/modules/nadota/ui/collapsible'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/modules/nadota/ui/alert-dialog'

interface Props extends BaseFieldProps {
  /**
   * ID del recurso padre (para operaciones de attach/detach)
   */
  parentId?: string | number

  /**
   * Nombre del recurso padre
   */
  parentResource?: string

  /**
   * Callback para refrescar los datos del padre
   */
  onRefresh?: () => void
}

const props = defineProps<Props>()

// Tipos validos de FieldType para validacion
const VALID_FIELD_TYPES = new Set(Object.values(FieldType))

// Umbral para mostrar collapsible (más de N items)
const COLLAPSIBLE_THRESHOLD = 3

const { loadField } = useFieldLoader({ defaultMode: FieldMode.INDEX })

// Estado del collapsible - cerrado por defecto
const isOpen = ref(false)

// Estado de los diálogos
const attachDialogOpen = ref(false)
const detachDialogOpen = ref(false)
const itemToDetach = ref<MorphedByManyItem | null>(null)

const value = useFieldValue(() => props.field, () => props.item)

// Composable para attach/detach
const {
  attachmentUrls,
  canAttach,
  canDetachItem,
  attach,
  detachItem,
  isAttaching,
  isDetaching,
  isProcessing,
} = useFieldAttachment({
  field: props.field,
  onAttachSuccess: () => props.onRefresh?.(),
  onDetachSuccess: () => props.onRefresh?.(),
})

interface PivotField {
  label: string
  attribute: string
  key: string
  type: string
  props?: {
    trueValue?: number | boolean
    falseValue?: number | boolean
  }
}

interface AttributeConfig {
  key: string
  label: string
  attribute?: string
  type: FieldType | string
  component?: string
  sortable?: boolean
  value?: unknown
  props?: Record<string, unknown>
  resource?: string
  relationType?: string
  relationAttribute?: string
  relationAttributeKey?: string
  optionsUrl?: string
}

interface MorphedByManyItem {
  id: number | string
  label?: string
  name?: string
  title?: string
  resource?: string
  deletedAt?: string | null
  pivot?: Record<string, unknown>
  attributes?: AttributeConfig[]
  permissions?: {
    view?: boolean
    update?: boolean
    delete?: boolean
    attach?: boolean
    detach?: boolean
  }
}

interface MorphedByManyValue {
  data: MorphedByManyItem[]
  meta?: {
    total?: number
    resource?: string
    fields?: { key: string; label: string; sortable?: boolean }[]
    hasMore?: boolean
  }
}

/**
 * Extrae los items del value
 * El value puede venir como { data: [...] } o como array directo
 */
const items = computed<MorphedByManyItem[]>(() => {
  if (!value.value) return []

  // Si es un objeto con propiedad data
  if (typeof value.value === 'object' && 'data' in value.value) {
    const val = value.value as MorphedByManyValue
    return Array.isArray(val.data) ? val.data : []
  }

  // Si es un array directo
  if (Array.isArray(value.value)) {
    return value.value as MorphedByManyItem[]
  }

  return []
})

/**
 * Obtiene el label para mostrar
 */
function getLabel(item: MorphedByManyItem): string {
  return (
    item.label ||
    item.name ||
    item.title ||
    (item as any)[props.field.relation?.labelAttribute || 'label'] ||
    String(item.id)
  )
}

/**
 * Determina si el link está habilitado
 */
function isLinkEnabled(item: MorphedByManyItem): boolean {
  if (!item.resource) return false
  if (item.deletedAt) return false
  return true
}

/**
 * Genera la ruta para el item
 */
function getRoute(item: MorphedByManyItem) {
  if (!isLinkEnabled(item)) return null

  return {
    name: 'resources.show',
    params: {
      resourceName: item.resource,
      resourceId: String(item.id)
    }
  }
}

/**
 * Obtiene los pivotFields desde el field config
 */
const pivotFields = computed<PivotField[]>(() => {
  // Primero buscar directamente en el field (FieldConfig ahora tiene pivotFields)
  if (props.field.pivotFields && props.field.pivotFields.length > 0) {
    return props.field.pivotFields as PivotField[]
  }

  // Luego buscar en componentProps
  const propsPivotFields = props.field.componentProps?.pivotFields as PivotField[] | undefined
  return propsPivotFields || []
})

/**
 * Verifica si hay pivotFields configurados
 */
const hasPivotFields = computed(() => pivotFields.value.length > 0)

/**
 * Obtiene los campos/columnas desde los atributos del primer item
 * Solo devuelve columnas si hay attributes con elementos
 */
const columns = computed<{ key: string; label: string; type: FieldType }[]>(() => {
  // Desde los atributos del primer item (solo si hay attributes con contenido)
  if (items.value.length > 0 && items.value[0].attributes && items.value[0].attributes.length > 0) {
    return items.value[0].attributes.map(attr => {
      const attrType = attr.type as string
      return {
        key: attr.key,
        label: attr.label,
        type: (VALID_FIELD_TYPES.has(attrType as FieldType) ? attrType : FieldType.TEXT) as FieldType,
      }
    })
  }

  return []
})

/**
 * Tiene columnas de atributos para mostrar
 */
const hasAttributeColumns = computed(() => columns.value.length > 0)

/**
 * Obtiene el valor de un atributo del item
 */
function getAttributeValue(item: MorphedByManyItem, key: string): unknown {
  const attribute = item.attributes?.find(a => a.key === key)
  return attribute?.value
}

/**
 * Obtiene el componente para renderizar un campo
 */
function getFieldComponent(type: FieldType | string) {
  return loadField(type as FieldType, FieldMode.INDEX)
}

/**
 * Construye el field config para el componente
 */
function buildFieldConfig(column: { key: string; label: string; type: FieldType }, item: MorphedByManyItem) {
  const attribute = item.attributes?.find(a => a.key === column.key)

  if (!attribute) {
    return {
      id: column.key,
      key: column.key,
      label: column.label,
      type: column.type,
      value: null,
      componentProps: {},
    }
  }

  // Construir relation config si es un campo de relacion
  let relation = undefined
  if (attribute.type === 'morphTo' || attribute.type === FieldType.MORPH_TO) {
    relation = {
      resource: (attribute.value as any)?.resource || attribute.resource || '',
      keyAttribute: attribute.relationAttributeKey || 'id',
      labelAttribute: attribute.relationAttribute || 'label',
      typeAttribute: attribute.props?.morphTypeAttribute || 'type',
      idAttribute: attribute.props?.morphIdAttribute || 'id',
    }
  } else if (attribute.type === 'belongsTo' || attribute.type === FieldType.BELONGS_TO) {
    relation = {
      resource: (attribute.value as any)?.resource || attribute.resource || '',
      keyAttribute: attribute.relationAttributeKey || 'id',
      labelAttribute: attribute.relationAttribute || 'label',
    }
  }

  return {
    id: attribute.key,
    key: attribute.key,
    label: attribute.label,
    type: attribute.type as FieldType,
    value: attribute.value,
    relation,
    componentProps: attribute.props ?? {},
  }
}

/**
 * Determinar si usar collapsible
 */
const useCollapsible = computed(() => items.value.length > COLLAPSIBLE_THRESHOLD)

/**
 * Obtiene el valor del pivot para un item y campo específico
 */
function getPivotValue(item: MorphedByManyItem, pivotField: PivotField): unknown {
  if (!item.pivot) return null
  return item.pivot[pivotField.key]
}

/**
 * Determina si un valor de pivot es "truthy" para campos checkbox
 */
function isPivotChecked(item: MorphedByManyItem, pivotField: PivotField): boolean {
  const value = getPivotValue(item, pivotField)
  const trueValue = pivotField.props?.trueValue ?? true

  return value === trueValue || value === true || value === 1
}

/**
 * Determina si el campo pivot es de tipo boolean/checkbox
 */
function isPivotBoolean(pivotField: PivotField): boolean {
  return ['checkbox', 'boolean', 'toggle'].includes(pivotField.type)
}

/**
 * Formatea el valor del pivot para mostrar
 */
function formatPivotValue(item: MorphedByManyItem, pivotField: PivotField): string {
  const value = getPivotValue(item, pivotField)
  if (value === null || value === undefined) return '--'
  return String(value)
}

/**
 * Verifica si un item puede ser desvinculado usando el composable
 */
function canItemBeDetached(item: MorphedByManyItem): boolean {
  // Primero verificar permiso individual del item
  if (item.permissions?.detach !== true) return false
  // Luego verificar capacidad general
  return canDetachItem({ id: item.id, permissions: item.permissions })
}

/**
 * Abre el diálogo de attach
 */
function openAttachDialog() {
  attachDialogOpen.value = true
}

/**
 * Maneja el attach de items
 */
async function handleAttach(itemIds: (number | string)[], pivot?: PivotDataInput) {
  await attach(itemIds, pivot)
  attachDialogOpen.value = false
}

/**
 * Abre el diálogo de confirmación para detach
 */
function openDetachDialog(item: MorphedByManyItem) {
  itemToDetach.value = item
  detachDialogOpen.value = true
}

/**
 * Confirma y ejecuta el detach
 */
async function confirmDetach() {
  if (itemToDetach.value) {
    await detachItem({ id: itemToDetach.value.id })
    detachDialogOpen.value = false
    itemToDetach.value = null
  }
}

/**
 * Cancela el detach
 */
function cancelDetach() {
  detachDialogOpen.value = false
  itemToDetach.value = null
}
</script>

<template>
  <div class="w-full">
    <!-- Sin items -->
    <div v-if="items.length === 0 && !canAttach" class="text-muted-foreground/50 text-xs">—</div>

    <!-- Sin items pero con capacidad de attach -->
    <div v-else-if="items.length === 0 && canAttach" class="space-y-2">
      <div class="flex items-center justify-end">
        <Button
          variant="outline"
          size="sm"
          class="h-6 text-[11px] font-medium gap-1 border-border/30 hover:bg-primary/5 hover:text-primary hover:border-primary/30 transition-all"
          :disabled="isProcessing"
          @click="openAttachDialog"
        >
          <Loader2 v-if="isAttaching" class="h-3 w-3 animate-spin" />
          <Plus v-else class="h-3 w-3" />
          {{ $t('nadota.nadotaAdd') }}
        </Button>
      </div>
      <div class="flex flex-col items-center justify-center py-4 px-4 border border-dashed border-border/30 rounded-lg">
        <p class="text-xs text-muted-foreground">{{ $t('nadota.nadotaNoRelatedElements') }}</p>
      </div>
    </div>

    <!-- Con collapsible (muchos items) -->
    <Collapsible v-else-if="useCollapsible" v-model:open="isOpen" class="w-full">
      <div class="flex items-center justify-between gap-2 py-1">
        <CollapsibleTrigger class="flex items-center gap-2 group cursor-pointer flex-1 min-w-0">
          <ChevronRight
            class="h-4 w-4 text-muted-foreground/60 transition-transform duration-200 flex-shrink-0"
            :class="{ 'rotate-90': isOpen }"
          />
          <Badge variant="secondary" class="px-2 py-0.5 text-xs font-medium">
            {{ items.length }} {{ $t('nadota.nadotaElements') }}
          </Badge>
          <span class="text-xs text-muted-foreground/50 group-hover:text-muted-foreground transition-colors">
            {{ isOpen ? $t('nadota.nadotaHide') : $t('nadota.nadotaViewAll') }}
          </span>
        </CollapsibleTrigger>
        <Button
          v-if="canAttach"
          variant="outline"
          size="sm"
          class="h-6 text-[11px] font-medium gap-1 border-border/30 hover:bg-primary/5 hover:text-primary hover:border-primary/30 transition-all flex-shrink-0"
          :disabled="isProcessing"
          @click.stop="openAttachDialog"
        >
          <Loader2 v-if="isAttaching" class="h-3 w-3 animate-spin" />
          <Plus v-else class="h-3 w-3" />
          {{ $t('nadota.nadotaAdd') }}
        </Button>
      </div>
      <CollapsibleContent class="pt-2">
        <div class="rounded-md border border-border/30 overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow class="border-b border-border/30 hover:bg-transparent">
                <TableHead class="h-8 w-[60px] px-3 text-left align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 bg-table-head">#</TableHead>
                <!-- Columna Nombre si no hay attributes ni pivotFields -->
                <TableHead v-if="!hasAttributeColumns && !hasPivotFields" class="h-8 px-3 text-left align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 bg-table-head">{{ $t('nadota.nadotaName') }}</TableHead>
                <!-- Attribute Columns -->
                <TableHead
                  v-for="column in columns"
                  :key="column.key"
                  class="h-8 px-3 text-left align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 bg-table-head"
                >
                  {{ $t(column.label) }}
                </TableHead>
                <!-- Pivot Columns -->
                <TableHead
                  v-for="pivotField in pivotFields"
                  :key="pivotField.key"
                  class="h-8 px-3 text-left align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 bg-table-head"
                >
                  {{ $t(pivotField.label) }}
                </TableHead>
                <TableHead v-if="items.some(canItemBeDetached)" class="h-8 px-3 text-right align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 w-[70px] bg-table-head">{{ $t('nadota.nadotaActions') }}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody class="[&_tr:last-child]:border-b-0">
              <TableRow
                v-for="item in items"
                :key="item.id"
                class="group border-b border-border/30 transition-colors hover:bg-secondary/30"
                :class="{ 'opacity-50': item.deletedAt }"
              >
                <TableCell class="px-3 py-2 w-[60px]">
                  <RouterLink
                    v-if="getRoute(item)"
                    :to="getRoute(item)!"
                    class="inline-flex items-center gap-1.5 text-foreground hover:text-foreground/80 transition-colors"
                  >
                    <span class="hover:underline text-xs font-medium">{{ item.id }}</span>
                    <ExternalLink class="h-3 w-3 text-primary" />
                  </RouterLink>
                  <span v-else class="text-xs font-medium text-foreground">{{ item.id }}</span>
                </TableCell>
                <!-- Columna Nombre si no hay attributes ni pivotFields -->
                <TableCell v-if="!hasAttributeColumns && !hasPivotFields" class="px-3 py-2">
                  <RouterLink
                    v-if="getRoute(item)"
                    :to="getRoute(item)!"
                    class="text-foreground hover:text-foreground/80 transition-colors"
                  >
                    <span class="hover:underline">{{ getLabel(item) }}</span>
                  </RouterLink>
                  <span v-else class="text-foreground">{{ getLabel(item) }}</span>
                </TableCell>
                <!-- Attribute Columns -->
                <TableCell
                  v-for="column in columns"
                  :key="`${item.id}-${column.key}`"
                  class="px-3 py-2 text-sm"
                >
                  <component
                    :is="getFieldComponent(column.type)"
                    :field="buildFieldConfig(column, item)"
                    :item="{ [column.key]: getAttributeValue(item, column.key) }"
                  />
                </TableCell>
                <!-- Pivot Columns -->
                <TableCell
                  v-for="pivotField in pivotFields"
                  :key="`${item.id}-${pivotField.key}`"
                  class="px-3 py-2 text-left"
                >
                  <template v-if="isPivotBoolean(pivotField)">
                    <div class="flex justify-start">
                      <Check v-if="isPivotChecked(item, pivotField)" class="h-4 w-4 text-chart-2" />
                      <X v-else class="h-4 w-4 text-muted-foreground/40" />
                    </div>
                  </template>
                  <template v-else>
                    <span class="text-sm text-foreground">{{ formatPivotValue(item, pivotField) }}</span>
                  </template>
                </TableCell>
                <TableCell v-if="items.some(canItemBeDetached)" class="px-3 py-2 text-right">
                  <Button
                    v-if="canItemBeDetached(item)"
                    variant="ghost"
                    size="icon"
                    class="h-7 w-7 opacity-60 group-hover:opacity-100 text-destructive hover:text-destructive hover:bg-destructive/10 transition-all"
                    :disabled="isDetaching"
                    :title="$t('nadota.nadotaUnlink')"
                    @click="openDetachDialog(item)"
                  >
                    <Loader2 v-if="isDetaching && itemToDetach?.id === item.id" class="h-3.5 w-3.5 animate-spin" />
                    <Trash2 v-else class="h-3.5 w-3.5" />
                  </Button>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </CollapsibleContent>
    </Collapsible>

    <!-- Sin collapsible (pocos items) -->
    <div v-else-if="items.length > 0" class="space-y-1">
      <!-- Header con botón Agregar -->
      <div v-if="canAttach" class="flex items-center justify-end py-1">
        <Button
          variant="outline"
          size="sm"
          class="h-6 text-[11px] font-medium gap-1 border-border/30 hover:bg-primary/5 hover:text-primary hover:border-primary/30 transition-all"
          :disabled="isProcessing"
          @click="openAttachDialog"
        >
          <Loader2 v-if="isAttaching" class="h-3 w-3 animate-spin" />
          <Plus v-else class="h-3 w-3" />
          {{ $t('nadota.nadotaAdd') }}
        </Button>
      </div>
      <div class="rounded-md border border-border/30 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow class="border-b border-border/30 hover:bg-transparent">
              <TableHead class="h-8 w-[60px] px-3 text-left align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 bg-table-head">#</TableHead>
              <!-- Columna Nombre si no hay attributes ni pivotFields -->
              <TableHead v-if="!hasAttributeColumns && !hasPivotFields" class="h-8 px-3 text-left align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 bg-table-head">{{ $t('nadota.nadotaName') }}</TableHead>
              <!-- Attribute Columns -->
              <TableHead
                v-for="column in columns"
                :key="column.key"
                class="h-8 px-3 text-left align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 bg-table-head"
              >
                {{ $t(column.label) }}
              </TableHead>
              <!-- Pivot Columns -->
              <TableHead
                v-for="pivotField in pivotFields"
                :key="pivotField.key"
                class="h-8 px-3 text-left align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 bg-table-head"
              >
                {{ $t(pivotField.label) }}
              </TableHead>
              <TableHead v-if="items.some(canItemBeDetached)" class="h-8 px-3 text-right align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 w-[70px] bg-table-head">{{ $t('nadota.nadotaActions') }}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody class="[&_tr:last-child]:border-b-0">
            <TableRow
              v-for="item in items"
              :key="item.id"
              class="group border-b border-border/30 transition-colors hover:bg-secondary/30"
              :class="{ 'opacity-50': item.deletedAt }"
            >
              <TableCell class="px-3 py-2 w-[60px]">
                <RouterLink
                  v-if="getRoute(item)"
                  :to="getRoute(item)!"
                  class="inline-flex items-center gap-1.5 text-foreground hover:text-foreground/80 transition-colors"
                >
                  <span class="hover:underline text-xs font-medium">{{ item.id }}</span>
                  <ExternalLink class="h-3 w-3 text-primary" />
                </RouterLink>
                <span v-else class="text-xs font-medium text-foreground">{{ item.id }}</span>
              </TableCell>
              <!-- Columna Nombre si no hay attributes ni pivotFields -->
              <TableCell v-if="!hasAttributeColumns && !hasPivotFields" class="px-3 py-2">
                <RouterLink
                  v-if="getRoute(item)"
                  :to="getRoute(item)!"
                  class="text-foreground hover:text-foreground/80 transition-colors"
                >
                  <span class="hover:underline">{{ getLabel(item) }}</span>
                </RouterLink>
                <span v-else class="text-foreground">{{ getLabel(item) }}</span>
              </TableCell>
              <!-- Attribute Columns -->
              <TableCell
                v-for="column in columns"
                :key="`${item.id}-${column.key}`"
                class="px-3 py-2 text-sm"
              >
                <component
                  :is="getFieldComponent(column.type)"
                  :field="buildFieldConfig(column, item)"
                  :item="{ [column.key]: getAttributeValue(item, column.key) }"
                />
              </TableCell>
              <!-- Pivot Columns -->
              <TableCell
                v-for="pivotField in pivotFields"
                :key="`${item.id}-${pivotField.key}`"
                class="px-3 py-2 text-left"
              >
                <template v-if="isPivotBoolean(pivotField)">
                  <div class="flex justify-start">
                    <Check v-if="isPivotChecked(item, pivotField)" class="h-4 w-4 text-chart-2" />
                    <X v-else class="h-4 w-4 text-muted-foreground/40" />
                  </div>
                </template>
                <template v-else>
                  <span class="text-sm text-foreground">{{ formatPivotValue(item, pivotField) }}</span>
                </template>
              </TableCell>
              <TableCell v-if="items.some(canItemBeDetached)" class="px-3 py-2 text-right">
                <Button
                  v-if="canItemBeDetached(item)"
                  variant="ghost"
                  size="icon"
                  class="h-7 w-7 opacity-60 group-hover:opacity-100 text-destructive hover:text-destructive hover:bg-destructive/10 transition-all"
                  :disabled="isDetaching"
                  :title="$t('nadota.nadotaUnlink')"
                  @click="openDetachDialog(item)"
                >
                  <Loader2 v-if="isDetaching && itemToDetach?.id === item.id" class="h-3.5 w-3.5 animate-spin" />
                  <Trash2 v-else class="h-3.5 w-3.5" />
                </Button>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </div>

    <!-- Attach Dialog -->
    <AttachDialog
      :open="attachDialogOpen"
      :urls="attachmentUrls"
      :field-key="field.key"
      :parent-id="parentId ?? (item as any)?.id ?? ''"
      :parent-resource="parentResource"
      :title="$t('nadota.nadotaAdd') + ' ' + $t(field.label)"
      :description="$t('nadota.nadotaSelectElementsToAdd', { field: $t(field.label) })"
      :pivot-fields="pivotFields"
      :loading="isAttaching"
      @update:open="attachDialogOpen = $event"
      @attach="handleAttach"
      @cancel="attachDialogOpen = false"
    />

    <!-- Detach Confirmation Dialog -->
    <AlertDialog v-model:open="detachDialogOpen">
      <AlertDialogContent class="border-border/30">
        <AlertDialogHeader>
          <AlertDialogTitle class="text-base">{{ $t('nadota.nadotaUnlinkElement') }}</AlertDialogTitle>
          <AlertDialogDescription class="text-sm text-muted-foreground">
            {{ $t('nadota.nadotaUnlinkConfirmMessage', { name: itemToDetach ? getLabel(itemToDetach) : '' }) }}
            {{ $t('nadota.nadotaUnlinkWarning') }}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel class="h-8 text-xs" @click="cancelDetach">{{ $t('nadota.common.cancel') }}</AlertDialogCancel>
          <AlertDialogAction
            class="h-8 text-xs bg-destructive/10 text-destructive-ink hover:bg-destructive/15"
            :disabled="isDetaching"
            @click="confirmDetach"
          >
            <Loader2 v-if="isDetaching" class="h-3.5 w-3.5 mr-1.5 animate-spin" />
            {{ $t('nadota.nadotaUnlink') }}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>
