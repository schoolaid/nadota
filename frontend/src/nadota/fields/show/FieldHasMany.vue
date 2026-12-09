<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import type { BaseFieldProps } from '@/modules/nadota'
import { FieldType, FieldMode } from '@/modules/nadota/types/FieldType'
import { useFieldValue } from '../../composables/useFieldValue'
import { useFieldAttachment } from '../../composables/useFieldAttachment'
import { useFieldLoader } from '../../hooks/useFieldLoader'
import { hasManyColumnType, isEmptyCustomCell } from './hasManyCells'
import { useRelationCreateContext } from '../../composables/useCreateContext'
import type { AnyCreateContext } from '../../types/RelationTypes'
import AttachDialog from '@/modules/nadota/views/ShowView/components/AttachDialog.vue'
import { ExternalLink, Trash2, ChevronRight, Plus, Loader2, FilePlus } from 'lucide-vue-next'
import { Button } from '@/modules/nadota/ui/button'
import { Badge } from '@/modules/nadota/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/modules/nadota/ui/table'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/modules/nadota/ui/collapsible'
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

  /**
   * Permisos de campo para attach/detach
   * Viene de permissions.fields[fieldKey] de la respuesta del recurso padre
   */
  fieldPermissions?: {
    attach?: boolean
    detach?: boolean
  }
}

const props = defineProps<Props>()

const router = useRouter()
const { buildCreateQueryParams } = useRelationCreateContext()

// Tipos validos de FieldType para validacion

// Umbral para mostrar collapsible (mas de N items)
const COLLAPSIBLE_THRESHOLD = 3

const { loadField } = useFieldLoader({ defaultMode: FieldMode.INDEX })

// Estado del collapsible - cerrado por defecto
const isOpen = ref(false)

// Estado de los diálogos
const attachDialogOpen = ref(false)
const detachDialogOpen = ref(false)
const itemToDetach = ref<HasManyItem | null>(null)

const value = useFieldValue(
  () => props.field,
  () => props.item,
)

// Composable para attach/detach
const {
  attachmentUrls,
  canAttach: canAttachFromComposable,
  canDetachItem: canDetachItemFromComposable,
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

// Combinar permisos del composable con permisos del recurso padre
const canAttach = computed(() => {
  // Si fieldPermissions.attach está definido, usarlo como override
  if (props.fieldPermissions?.attach !== undefined) {
    return props.fieldPermissions.attach && canAttachFromComposable.value
  }
  return canAttachFromComposable.value
})

// Verifica si un item puede ser desvinculado
const canDetachFromParent = computed(() => {
  if (props.fieldPermissions?.detach !== undefined) {
    return props.fieldPermissions.detach
  }
  return true // Por defecto permitido si no hay override
})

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

interface HasManyItem {
  id: number | string
  label?: string
  name?: string
  title?: string
  resource?: string
  deletedAt?: string | null
  attributes?: AttributeConfig[]
  permissions?: {
    view?: boolean
    update?: boolean
    delete?: boolean
    attach?: boolean
    detach?: boolean
  }
}

interface HasManyValue {
  data: HasManyItem[]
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
const items = computed<HasManyItem[]>(() => {
  if (!value.value) return []

  // Si es un objeto con propiedad data
  if (typeof value.value === 'object' && 'data' in value.value) {
    const val = value.value as HasManyValue
    return Array.isArray(val.data) ? val.data : []
  }

  // Si es un array directo
  if (Array.isArray(value.value)) {
    return value.value as HasManyItem[]
  }

  return []
})

/**
 * Obtiene el label para mostrar
 */
function getLabel(item: HasManyItem): string {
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
function isLinkEnabled(item: HasManyItem): boolean {
  if (!item.id) return false
  if (!item.resource) return false
  if (item.deletedAt) return false
  return true
}

/**
 * Genera la ruta para el item
 */
function getRoute(item: HasManyItem) {
  if (!isLinkEnabled(item)) return null

  return {
    name: 'resources.show',
    params: {
      resourceName: item.resource,
      resourceId: String(item.id),
    },
  }
}

/**
 * Determinar si usar collapsible
 */
const useCollapsible = computed(() => items.value.length > COLLAPSIBLE_THRESHOLD)

/**
 * Determina si mostrar la columna de ID
 * Solo se muestra si al menos un item tiene ID
 */
const showIdColumn = computed(() =>
  items.value.some((item) => item.id !== undefined && item.id !== null),
)

/**
 * Obtiene los campos/columnas desde los atributos del primer item
 * Solo devuelve columnas si hay attributes con elementos
 */
const columns = computed<{ key: string; label: string; type: FieldType }[]>(() => {
  // Desde los atributos del primer item (solo si hay attributes con contenido)
  const attributes = items.value[0]?.attributes
  if (attributes && attributes.length > 0) {
    return attributes.map((attr) => ({
      key: attr.key,
      label: attr.label,
      type: hasManyColumnType({ type: attr.type as string, props: attr.props }),
    }))
  }

  return []
})

/**
 * Tiene columnas de atributos para mostrar
 * Si no hay, se mostrará la columna "Nombre" con el label
 */
const hasAttributeColumns = computed(() => columns.value.length > 0)

/**
 * Obtiene el valor de un atributo del item
 */
function getAttributeValue(item: HasManyItem, key: string): unknown {
  const attribute = item.attributes?.find((a) => a.key === key)
  return attribute?.value
}

/**
 * Obtiene el componente para renderizar un campo
 */
function getFieldComponent(type: FieldType | string) {
  // FieldCustomComponent (carga el componentPath del campo) existe solo en show/ y sirve igual en
  // una celda; en index/ no hay y se mostraría el respaldo.
  if (type === FieldType.CUSTOM_COMPONENT) return loadField(FieldType.CUSTOM_COMPONENT, FieldMode.SHOW)
  return loadField(type as FieldType, FieldMode.INDEX)
}

/** Componente de una celda: una custom sin valor pinta el «—» de texto (ver isEmptyCustomCell). */
function getCellComponent(column: { key: string; type: FieldType }, item: HasManyItem) {
  if (isEmptyCustomCell(column.type, getAttributeValue(item, column.key))) {
    return loadField(FieldType.TEXT, FieldMode.INDEX)
  }
  return getFieldComponent(column.type)
}

/**
 * Construye el field config para el componente
 */
function buildFieldConfig(
  column: { key: string; label: string; type: FieldType },
  item: HasManyItem,
) {
  const attribute = item.attributes?.find((a) => a.key === column.key)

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
 * Nombre del recurso relacionado
 * Se obtiene de: field.relation?.resource, field.componentProps?.resource, o del primer item
 */
const relatedResourceName = computed<string | null>(() => {
  // Desde la configuración de la relación
  if (props.field.relation?.resource) {
    return props.field.relation.resource
  }
  // Desde componentProps
  const componentProps = props.field.componentProps as Record<string, unknown> | undefined
  if (componentProps?.resource) {
    return componentProps.resource as string
  }
  // Desde el primer item
  if (items.value.length > 0 && items.value[0].resource) {
    return items.value[0].resource
  }
  return null
})

/**
 * Obtiene el createContext desde la configuración de la relación
 */
const createContext = computed<AnyCreateContext | undefined>(() => {
  return props.field.relation?.createContext
})

/**
 * Determina si se puede crear nuevos items (tiene createContext o canCreate)
 */
const canCreate = computed<boolean>(() => {
  // Si hay createContext, siempre puede crear
  if (createContext.value) return true
  // Si canCreate está explícitamente definido, usarlo
  if (props.field.relation?.canCreate !== undefined) {
    return props.field.relation.canCreate
  }
  // Por defecto, puede crear si hay nombre de recurso relacionado
  return !!relatedResourceName.value
})

/**
 * Ruta para crear un nuevo elemento del recurso relacionado
 * Si hay createContext, incluye los query params de prefill/lock
 */
const createRoute = computed(() => {
  if (!relatedResourceName.value) return null

  // Si hay createContext, usar los query params
  if (createContext.value) {
    const queryParams = buildCreateQueryParams(createContext.value)
    return {
      name: 'resources.create',
      params: {
        resourceName: relatedResourceName.value,
      },
      query: queryParams,
    }
  }

  // Sin createContext, ruta simple
  return {
    name: 'resources.create',
    params: {
      resourceName: relatedResourceName.value,
    },
  }
})

/**
 * Determina si se puede mostrar el botón de crear: canCreate (o createContext) y el nombre del
 * recurso relacionado. Crear un registro nuevo y vincular uno existente son permisos distintos: el
 * servidor ya resuelve canCreate con la política `create` del recurso relacionado
 * (HasMany::resolveCanCreate), y fieldPermissions.attach solo decide el botón «Agregar».
 */
const canShowCreateButton = computed(() => {
  return canCreate.value && !!relatedResourceName.value
})

/**
 * Verifica si un item puede ser desvinculado usando el composable
 */
function canItemBeDetached(item: HasManyItem): boolean {
  // Primero verificar permiso del recurso padre
  if (!canDetachFromParent.value) return false
  // Luego verificar permiso individual del item
  if (item.permissions?.detach !== true) return false
  // Finalmente verificar capacidad general del composable
  return canDetachItemFromComposable({ id: item.id, permissions: item.permissions })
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
async function handleAttach(itemIds: (number | string)[]) {
  await attach(itemIds)
  attachDialogOpen.value = false
}

/**
 * Abre el diálogo de confirmación para detach
 */
function openDetachDialog(item: HasManyItem) {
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
    <!-- Sin items y sin capacidad de attach o crear -->
    <div
      v-if="items.length === 0 && !canAttach && !canShowCreateButton"
      class="text-muted-foreground/50 text-xs"
    >
      —
    </div>

    <!-- Sin items pero con capacidad de attach o crear -->
    <div v-else-if="items.length === 0 && (canAttach || canShowCreateButton)" class="space-y-2">
      <div class="flex items-center justify-end gap-1.5">
        <RouterLink v-if="canShowCreateButton && createRoute" :to="createRoute">
          <Button
            variant="outline"
            size="sm"
            class="h-6 text-[11px] font-medium gap-1 border-border/30 hover:bg-chart-2/5 hover:text-chart-2 hover:border-chart-2/30 transition-all"
          >
            <FilePlus class="h-3 w-3" />
            {{ $t('nadota.common.create') }}
          </Button>
        </RouterLink>
        <Button
          v-if="canAttach"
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
      <div
        class="flex flex-col items-center justify-center py-4 px-4 border border-dashed border-border/30 rounded-lg"
      >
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
          <span
            class="text-xs text-muted-foreground/50 group-hover:text-muted-foreground transition-colors"
          >
            {{ isOpen ? $t('nadota.nadotaHide') : $t('nadota.nadotaViewAll') }}
          </span>
        </CollapsibleTrigger>
        <div class="flex items-center gap-1.5 flex-shrink-0">
          <RouterLink v-if="canShowCreateButton && createRoute" :to="createRoute" @click.stop>
            <Button
              variant="outline"
              size="sm"
              class="h-6 text-[11px] font-medium gap-1 border-border/30 hover:bg-chart-2/5 hover:text-chart-2 hover:border-chart-2/30 transition-all"
            >
              <FilePlus class="h-3 w-3" />
              {{ $t('nadota.common.create') }}
            </Button>
          </RouterLink>
          <Button
            v-if="canAttach"
            variant="outline"
            size="sm"
            class="h-6 text-[11px] font-medium gap-1 border-border/30 hover:bg-primary/5 hover:text-primary hover:border-primary/30 transition-all"
            :disabled="isProcessing"
            @click.stop="openAttachDialog"
          >
            <Loader2 v-if="isAttaching" class="h-3 w-3 animate-spin" />
            <Plus v-else class="h-3 w-3" />
            {{ $t('nadota.nadotaAdd') }}
          </Button>
        </div>
      </div>
      <CollapsibleContent class="pt-2">
        <div class="rounded-md border border-border/30 overflow-hidden">
          <Table class="table-fixed w-full">
            <TableHeader>
              <TableRow class="border-b border-border/30 hover:bg-transparent">
                <TableHead
                  v-if="showIdColumn"
                  class="h-8 w-[60px] px-3 text-left align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 bg-table-head"
                  >#</TableHead
                >
                <!-- Columna Nombre si no hay attributes -->
                <TableHead
                  v-if="!hasAttributeColumns"
                  class="h-8 px-3 text-left align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 bg-table-head w-[200px] min-w-[200px]"
                  >{{ $t('nadota.nadotaName') }}</TableHead
                >
                <!-- Columnas de attributes -->
                <TableHead
                  v-for="column in columns"
                  :key="column.key"
                  class="h-8 px-3 text-left align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 bg-table-head w-[200px] min-w-[200px]"
                >
                  {{ $t(column.label) }}
                </TableHead>
                <TableHead
                  v-if="items.some(canItemBeDetached)"
                  class="h-8 px-3 text-right align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 w-[70px] bg-table-head"
                  >{{ $t('nadota.nadotaActions') }}</TableHead
                >
              </TableRow>
            </TableHeader>
            <TableBody class="[&_tr:last-child]:border-b-0">
              <TableRow
                v-for="(item, index) in items"
                :key="item.id ?? index"
                class="group border-b border-border/30 transition-colors hover:bg-secondary/30"
                :class="{ 'opacity-50': item.deletedAt }"
              >
                <TableCell v-if="showIdColumn" class="px-3 py-2 w-[60px]">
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
                <!-- Columna Nombre si no hay attributes -->
                <TableCell
                  v-if="!hasAttributeColumns"
                  class="px-3 py-2 whitespace-normal align-top w-[200px] min-w-[200px] overflow-hidden"
                >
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
                  :key="`${item.id ?? index}-${column.key}`"
                  class="px-3 py-2 text-sm whitespace-normal align-top w-[200px] min-w-[200px] overflow-hidden"
                >
                  <component
                    :is="getCellComponent(column, item)"
                    :field="buildFieldConfig(column, item)"
                    :item="{ [column.key]: getAttributeValue(item, column.key) }"
                  />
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
                    <Loader2
                      v-if="isDetaching && itemToDetach?.id === item.id"
                      class="h-3.5 w-3.5 animate-spin"
                    />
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
      <!-- Header con botones Crear y Agregar -->
      <div
        v-if="canAttach || canShowCreateButton"
        class="flex items-center justify-end gap-1.5 py-1"
      >
        <RouterLink v-if="canShowCreateButton && createRoute" :to="createRoute">
          <Button
            variant="outline"
            size="sm"
            class="h-6 text-[11px] font-medium gap-1 border-border/30 hover:bg-chart-2/5 hover:text-chart-2 hover:border-chart-2/30 transition-all"
          >
            <FilePlus class="h-3 w-3" />
            {{ $t('nadota.common.create') }}
          </Button>
        </RouterLink>
        <Button
          v-if="canAttach"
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
        <Table class="table-fixed w-full">
          <TableHeader>
            <TableRow class="border-b border-border/30 hover:bg-transparent">
              <TableHead
                v-if="showIdColumn"
                class="h-8 w-[60px] px-3 text-left align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 bg-table-head"
                >#</TableHead
              >
              <!-- Columna Nombre si no hay attributes -->
              <TableHead
                v-if="!hasAttributeColumns"
                class="h-8 px-3 text-left align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 bg-table-head w-[200px] min-w-[200px]"
                >{{ $t('nadota.nadotaName') }}</TableHead
              >
              <!-- Columnas de attributes -->
              <TableHead
                v-for="column in columns"
                :key="column.key"
                class="h-8 px-3 text-left align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 bg-table-head w-[200px] min-w-[200px]"
              >
                {{ $t(column.label) }}
              </TableHead>
              <TableHead
                v-if="items.some(canItemBeDetached)"
                class="h-8 px-3 text-right align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 w-[70px] bg-table-head"
                >{{ $t('nadota.nadotaActions') }}</TableHead
              >
            </TableRow>
          </TableHeader>
          <TableBody class="[&_tr:last-child]:border-b-0">
            <TableRow
              v-for="(item, index) in items"
              :key="item.id ?? index"
              class="group border-b border-border/30 transition-colors hover:bg-secondary/30"
              :class="{ 'opacity-50': item.deletedAt }"
            >
              <TableCell v-if="showIdColumn" class="px-3 py-2 w-[60px]">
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
              <!-- Columna Nombre si no hay attributes -->
              <TableCell
                v-if="!hasAttributeColumns"
                class="px-3 py-2 whitespace-normal align-top w-[200px] min-w-[200px] overflow-hidden"
              >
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
                :key="`${item.id ?? index}-${column.key}`"
                class="px-3 py-2 text-sm whitespace-normal align-top w-[200px] min-w-[200px] overflow-hidden"
              >
                <component
                  :is="getCellComponent(column, item)"
                  :field="buildFieldConfig(column, item)"
                  :item="{ [column.key]: getAttributeValue(item, column.key) }"
                />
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
                  <Loader2
                    v-if="isDetaching && itemToDetach?.id === item.id"
                    class="h-3.5 w-3.5 animate-spin"
                  />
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
            {{
              $t('nadota.nadotaUnlinkConfirmMessage', { name: itemToDetach ? getLabel(itemToDetach) : '' })
            }}
            {{ $t('nadota.nadotaUnlinkWarning') }}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel class="h-8 text-xs" @click="cancelDetach">{{
            $t('nadota.common.cancel')
          }}</AlertDialogCancel>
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
