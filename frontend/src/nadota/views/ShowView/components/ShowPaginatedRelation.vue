<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { ShowFieldConfig, PaginatedRelationItem } from '@/modules/nadota/types/ShowViewConfig'
import type { PivotDataInput } from '@/modules/nadota/types/AttachmentTypes'
import type { AnyCreateContext } from '@/modules/nadota/types/RelationTypes'
import { useShowPaginatedRelation } from '../composables/useShowPaginatedRelation'
import { useRelationCreateContext } from '@/modules/nadota/composables/useCreateContext'
import { FieldType, FieldMode } from '@/modules/nadota/types/FieldType'
import { useFieldLoader } from '@/modules/nadota/hooks/useFieldLoader'
import { useUserPreferences } from '@/modules/nadota/composables/utilities/useUserPreferences'
import { PaginationApp } from '@/modules/nadota'
import { FiltersWrapper } from '@/modules/nadota/filters'
import type { FiltersObject } from '@/modules/nadota/filters'
import AttachDialog from './AttachDialog.vue'
import { Button } from '@/modules/nadota/ui/button'
import { Input } from '@/modules/nadota/ui/input'
import { Badge } from '@/modules/nadota/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/modules/nadota/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/modules/nadota/ui/dropdown-menu'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/modules/nadota/ui/table'
import { Skeleton } from '@/modules/nadota/ui/skeleton'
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
import {
  Plus,
  Trash2,
  ExternalLink,
  Loader2,
  Search,
  ChevronDown,
  Link2,
  FilePlus,
  Filter,
  CheckCircle2,
  X,
  Info,
  AlertCircle,
  AlertTriangle,
  InfoIcon,
} from 'lucide-vue-next'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/modules/nadota/ui/tooltip'

interface Props {
  /**
   * Configuración del campo de relación
   */
  field: ShowFieldConfig

  /**
   * ID del recurso padre
   */
  parentId: string | number

  /**
   * Nombre del recurso padre
   */
  parentResource?: string

  /**
   * Scope para persistir el estado colapsado (ej: 'show:users')
   */
  persistScope?: string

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

const { t, te } = useI18n()

const { buildCreateQueryParams } = useRelationCreateContext()

/**
 * Helper para traducir con fallback
 */
function translateLabel(key: string): string {
  return te(key) ? t(key) : key
}

/**
 * Configuración del alert según el tipo
 */
const alertConfig = computed(() => {
  if (!props.field.alert) return null

  const configs = {
    info: {
      icon: InfoIcon,
      class:
        'bg-primary/10 border-primary/30 text-primary-ink',
      iconClass: 'text-primary-ink',
    },
    warning: {
      icon: AlertTriangle,
      class:
        'bg-warning/10 border-warning/30 text-warning-ink',
      iconClass: 'text-warning-ink',
    },
    error: {
      icon: AlertCircle,
      class:
        'bg-destructive/10 border-destructive/30 text-destructive-ink',
      iconClass: 'text-destructive-ink',
    },
    success: {
      icon: CheckCircle2,
      class:
        'bg-success/10 border-success/30 text-success-ink',
      iconClass: 'text-success-ink',
    },
  }

  return configs[props.field.alert.type] || configs.info
})

// Preferencias de usuario (si hay scope)
const preferences = props.persistScope ? useUserPreferences(props.persistScope) : null

// Determinar estado inicial: preferencia guardada > cerrado por defecto
const getInitialState = (): boolean => {
  if (preferences && props.field.key) {
    const saved = preferences.isRelationCollapsed(props.field.key)
    if (saved !== undefined) {
      return !saved // Invertir porque isOpen es lo opuesto a collapsed
    }
  }
  return false // Cerrado por defecto
}

// Estado del collapsible
const isOpen = ref(getInitialState())

// Persistir cambios
watch(isOpen, (open) => {
  if (preferences && props.field.key) {
    preferences.setRelationCollapsed(props.field.key, !open)
  }
})

const { loadField } = useFieldLoader({ defaultMode: FieldMode.INDEX })

// Composable para manejar la relación paginada
const {
  items,
  totalItems,
  isLoading,
  isFetching,
  paginationKey,
  searchQuery,
  setSearch,
  filters,
  filterFields,
  hasFilters,
  updateFilters,
  clearFilters,
  columns,
  hasAttributeColumns,
  pivotColumns,
  pivotFields,
  hasPivot,
  attachmentUrls,
  canAttach,
  attach,
  isAttaching,
  canDetach,
  detachItem,
  isDetaching,
  isProcessing,
  refetch,
} = useShowPaginatedRelation({
  field: props.field,
  parentId: props.parentId,
  parentResource: props.parentResource,
  fieldPermissions: props.fieldPermissions,
})

/**
 * Obtiene el createContext desde la configuración de la relación paginada
 */
const createContext = computed<AnyCreateContext | undefined>(() => {
  return props.field.paginatedRelation?.createContext
})

/**
 * Nombre del recurso relacionado
 */
const relatedResourceName = computed<string | null>(() => {
  // Desde createContext
  if (createContext.value) {
    return createContext.value.relatedResource
  }
  // Desde paginatedRelation
  if (props.field.paginatedRelation?.resource) {
    return props.field.paginatedRelation.resource
  }
  // Desde relation config
  if (props.field.relation?.resource) {
    return props.field.relation.resource
  }
  return null
})

/**
 * Determina si se puede crear nuevos items (tiene createContext o canCreate)
 * También verifica el permiso de attach del recurso padre
 */
const canCreate = computed<boolean>(() => {
  // Si fieldPermissions.attach está definido y es false, no puede crear
  if (props.fieldPermissions?.attach === false) return false
  // Si hay createContext, siempre puede crear
  if (createContext.value) return true
  // Si canCreate está explícitamente definido en paginatedRelation, usarlo
  if (props.field.paginatedRelation?.canCreate !== undefined) {
    return props.field.paginatedRelation.canCreate
  }
  return false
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

// Estado local para el input de búsqueda (debounce)
const localSearchQuery = ref(searchQuery.value)
let searchTimeout: ReturnType<typeof setTimeout> | null = null

function handleSearchInput(value: string) {
  localSearchQuery.value = value

  // Debounce de 300ms
  if (searchTimeout) {
    clearTimeout(searchTimeout)
  }
  searchTimeout = setTimeout(() => {
    setSearch(value)
  }, 300)
}

// Estado local para filtros (se aplican al hacer click en "Aplicar")
const localFilters = ref<FiltersObject>({ ...filters.value })

// Sincronizar filtros locales cuando cambian los filtros aplicados
watch(
  filters,
  (newFilters) => {
    localFilters.value = { ...newFilters }
  },
  { deep: true },
)

// Contar filtros activos
const activeFiltersCount = computed(() => {
  if (!filters.value) return 0
  return Object.values(filters.value).filter((value) => {
    if (value === undefined || value === null || value === '') return false
    if (Array.isArray(value) && value.length === 0) return false
    if (typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0)
      return false
    return true
  }).length
})

// Handler para aplicar filtros
function handleApplyFilters() {
  updateFilters(localFilters.value)
}

// Handler para limpiar filtros
function handleClearFilters() {
  localFilters.value = {}
  clearFilters()
}

// Estado para el diálogo de confirmación de detach
const detachDialogOpen = ref(false)
const itemToDetach = ref<PaginatedRelationItem | null>(null)

// Estado para el diálogo de attach
const attachDialogOpen = ref(false)

/**
 * Abre el diálogo de attach
 */
function openAttachDialog() {
  attachDialogOpen.value = true
}

/**
 * Maneja el attach de items
 */
async function handleAttach(items: (number | string)[], pivot?: PivotDataInput) {
  await attach(items, pivot)
  attachDialogOpen.value = false
}

/**
 * Abre el diálogo de confirmación para detach
 */
function openDetachDialog(item: PaginatedRelationItem) {
  itemToDetach.value = item
  detachDialogOpen.value = true
}

/**
 * Confirma y ejecuta el detach
 */
async function confirmDetach() {
  if (itemToDetach.value) {
    await detachItem(itemToDetach.value)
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

/**
 * Obtiene el label del item
 */
function getItemLabel(item: PaginatedRelationItem): string {
  return item.label || String(item.id)
}

/**
 * Genera la ruta para ver el detalle del item
 */
function getItemRoute(item: PaginatedRelationItem) {
  if (!item.id) return null
  if (!item.resource) return null

  return {
    name: 'resources.show',
    params: {
      resourceName: item.resource,
      resourceId: String(item.id),
    },
  }
}

/**
 * Determina si mostrar la columna de ID
 * Solo se muestra si al menos un item tiene ID
 */
const showIdColumn = computed(() =>
  items.value.some((item) => item.id !== undefined && item.id !== null),
)

/**
 * Determina si mostrar la columna de acciones
 * Solo se muestra si al menos un item puede ser detached
 */
const showActionsColumn = computed(() => items.value.some((item) => canDetach(item)))

/**
 * Obtiene el valor de un atributo del item
 */
function getAttributeValue(item: PaginatedRelationItem, key: string): unknown {
  const attribute = item.attributes?.find((a) => a.key === key)
  return attribute?.value
}

/**
 * Obtiene el componente para renderizar un campo
 */
function getFieldComponent(type: FieldType) {
  return loadField(type, FieldMode.INDEX)
}

/**
 * Construye el field config para el componente
 * Usa la información del attribute para construir relation config para campos como morphTo, belongsTo
 */
function buildFieldConfig(
  column: {
    id: string
    key: string
    label: string
    type: FieldType
    componentProps?: Record<string, unknown>
  },
  item: PaginatedRelationItem,
) {
  const attribute = item.attributes?.find((a) => a.key === column.key)

  if (!attribute) {
    return {
      id: column.id,
      key: column.key,
      label: column.label,
      type: column.type,
      value: null,
      componentProps: column.componentProps ?? {},
    }
  }

  // Construir relation config si es un campo de relación
  let relation = undefined
  const attrType = attribute.type || attribute.component?.replace('Field', '').toLowerCase()

  if (
    attrType === 'morphTo' ||
    attrType === FieldType.MORPH_TO ||
    column.type === FieldType.MORPH_TO
  ) {
    relation = {
      resource: (attribute.value as any)?.resource || '',
      keyAttribute: attribute.props?.morphIdAttribute || 'id',
      labelAttribute: 'label',
      typeAttribute: attribute.props?.morphTypeAttribute || 'type',
      idAttribute: attribute.props?.morphIdAttribute || 'id',
    }
  } else if (
    attrType === 'belongsTo' ||
    attrType === FieldType.BELONGS_TO ||
    column.type === FieldType.BELONGS_TO
  ) {
    relation = {
      resource: (attribute.value as any)?.resource || '',
      keyAttribute: 'id',
      labelAttribute: 'label',
    }
  }

  return {
    id: column.id,
    key: column.key,
    label: column.label,
    type: column.type,
    value: attribute.value,
    relation,
    componentProps: {
      ...column.componentProps,
      ...attribute.props,
    },
  }
}

/**
 * Obtiene el valor de un campo pivot
 */
function getPivotValue(item: PaginatedRelationItem, key: string): unknown {
  return item.pivot?.[key]
}

/**
 * Construye el field config para un campo pivot
 */
function buildPivotFieldConfig(
  pivotCol: {
    id: string
    key: string
    label: string
    type: FieldType
    componentProps?: Record<string, unknown>
  },
  item: PaginatedRelationItem,
) {
  return {
    id: pivotCol.id,
    key: pivotCol.key,
    label: pivotCol.label,
    type: pivotCol.type,
    value: getPivotValue(item, pivotCol.key),
    componentProps: pivotCol.componentProps ?? {},
  }
}
</script>

<template>
  <Card class="mt-6 p-2 sm:p-4">
    <Collapsible v-model:open="isOpen" class="w-full">
      <!-- Card Header with Collapsible Trigger -->
      <CardHeader class="pb-0">
        <div class="flex items-center justify-between">
          <CollapsibleTrigger class="flex items-center gap-3 group cursor-pointer flex-1">
            <div
              class="flex items-center justify-center w-8 h-8 rounded-lg bg-primary/10 text-primary"
            >
              <Link2 class="h-4 w-4" />
            </div>
            <div class="flex flex-col items-start">
              <div class="flex items-center gap-1.5">
                <CardTitle class="text-sm font-semibold">
                  {{ $t(field.label) }}
                </CardTitle>
                <TooltipProvider v-if="field.helpText">
                  <Tooltip>
                    <TooltipTrigger as-child @click.stop>
                      <Info
                        class="h-3.5 w-3.5 text-muted-foreground/40 hover:text-primary cursor-help transition-colors"
                      />
                    </TooltipTrigger>
                    <TooltipContent side="top" class="max-w-xs text-xs">
                      {{ translateLabel(field.helpText) }}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
              <span class="text-xs text-muted-foreground">
                {{ totalItems }} {{ totalItems === 1 ? $t('nadota.item') : $t('nadota.items') }}
              </span>
            </div>
            <ChevronDown
              class="h-4 w-4 text-muted-foreground/60 transition-transform duration-200 ml-2"
              :class="{ '-rotate-180': isOpen }"
            />
          </CollapsibleTrigger>

          <!-- Create & Attach Buttons -->
          <div class="flex items-center gap-1.5">
            <!-- Create Button -->
            <RouterLink v-if="canCreate && createRoute" :to="createRoute" @click.stop>
              <Button
                variant="outline"
                size="sm"
                class="h-8 text-xs font-medium gap-1.5 border-border/40 hover:bg-chart-2/5 hover:text-chart-2 hover:border-chart-2/30 transition-all"
              >
                <FilePlus class="h-3.5 w-3.5" />
                {{ $t('nadota.common.create') }}
              </Button>
            </RouterLink>

            <!-- Attach Button -->
            <Button
              v-if="canAttach"
              variant="outline"
              size="sm"
              class="h-8 text-xs font-medium gap-1.5 border-border/40 hover:bg-primary/5 hover:text-primary hover:border-primary/30 transition-all"
              :disabled="isProcessing"
              @click.stop="openAttachDialog"
            >
              <Loader2 v-if="isAttaching" class="h-3.5 w-3.5 animate-spin" />
              <Plus v-else class="h-3.5 w-3.5" />
              {{ $t('nadota.nadotaAdd') }}
            </Button>
          </div>
        </div>
      </CardHeader>

      <!-- Alert -->
      <div v-if="field.alert && alertConfig" class="px-6 pt-3 mb-3">
        <div
          :class="['flex items-start gap-2 px-3 py-2 rounded-md border text-xs', alertConfig.class]"
        >
          <component
            :is="alertConfig.icon"
            :class="['h-3.5 w-3.5 mt-0.5 shrink-0', alertConfig.iconClass]"
          />
          <span>{{ translateLabel(field.alert.text) }}</span>
        </div>
      </div>

      <!-- Collapsible Content -->
      <CollapsibleContent>
        <CardContent class="pt-4 space-y-3">
          <!-- Search Bar & Filters -->
          <div class="flex items-center gap-2">
            <div class="relative flex-1 max-w-xs">
              <Search
                class="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground/60"
              />
              <Input
                type="text"
                :placeholder="$t('nadota.searchDots')"
                :model-value="localSearchQuery"
                class="h-8 pl-8 pr-3 text-sm bg-secondary/30 border-border/40 rounded-md focus:bg-background focus:border-primary/30"
                @update:model-value="handleSearchInput"
              />
            </div>

            <!-- Filters Dropdown -->
            <DropdownMenu v-if="hasFilters">
              <DropdownMenuTrigger as-child>
                <Button
                  variant="outline"
                  size="sm"
                  class="h-8 gap-2 text-xs font-medium border-border/40 hover:bg-primary/5 hover:text-primary hover:border-primary/30 transition-all"
                >
                  <Filter class="h-3.5 w-3.5" />
                  <span>{{ $t('nadota.common.filters') }}</span>
                  <Badge
                    v-if="activeFiltersCount > 0"
                    class="ml-1 h-4 min-w-4 px-1 flex items-center justify-center text-[10px] bg-primary text-primary-foreground"
                  >
                    {{ activeFiltersCount }}
                  </Badge>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                :collision-padding="16"
                class="w-[min(560px,calc(100vw-2rem))] max-h-[80vh] overflow-y-auto p-0 rounded-md border-border/40"
              >
                <div class="flex flex-col h-full max-h-[80vh]">
                  <div class="p-4 flex-1 overflow-y-auto">
                    <!-- Título del dropdown -->
                    <div class="mb-4 pb-3 border-b border-border/40">
                      <h3 class="text-sm font-semibold text-foreground">{{ $t('nadota.common.filters') }}</h3>
                      <p v-if="activeFiltersCount > 0" class="text-xs text-muted-foreground mt-1">
                        {{
                          $t('nadota.activeFilters', { count: activeFiltersCount }) ||
                          `${activeFiltersCount} ${activeFiltersCount === 1 ? $t('nadota.activeFilterSingular') : $t('nadota.activeFiltersPlural')}`
                        }}
                      </p>
                    </div>

                    <FiltersWrapper
                      :fields="filterFields"
                      :filters="localFilters"
                      :compact="true"
                      :show-label="true"
                      variant="dropdown"
                      @update:filters="
                        (updates) => {
                          localFilters = { ...localFilters, ...updates }
                        }
                      "
                    />
                  </div>

                  <!-- Footer con botones de acción -->
                  <div
                    class="p-3 border-t border-border/40 bg-secondary/20 flex items-center justify-between gap-2"
                  >
                    <Button
                      variant="ghost"
                      size="sm"
                      class="h-8 text-xs hover:bg-destructive/10 hover:text-destructive"
                      @click="handleClearFilters"
                    >
                      <X class="h-3.5 w-3.5 mr-1.5" />
                      {{ $t('nadota.common.clear') }}
                    </Button>

                    <Button size="sm" class="h-8 text-xs" @click="handleApplyFilters">
                      <CheckCircle2 class="h-3.5 w-3.5 mr-1.5" />
                      {{ $t('nadota.common.apply') }}
                    </Button>
                  </div>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <!-- Loading State -->
          <div v-if="isLoading" class="space-y-2">
            <Skeleton v-for="i in 4" :key="i" class="h-10 w-full rounded-md" />
          </div>

          <!-- Empty State -->
          <div
            v-else-if="items.length === 0"
            class="flex flex-col items-center justify-center py-8 px-4 border border-dashed border-border/40 rounded-lg"
          >
            <div
              class="flex items-center justify-center w-10 h-10 rounded-full bg-secondary/50 mb-3"
            >
              <Search class="w-4 h-4 text-muted-foreground/50" />
            </div>
            <p class="text-sm text-muted-foreground">{{ $t('nadota.noRelatedItems') }}</p>
          </div>

          <!-- Table -->
          <template v-else>
            <div class="rounded-lg border border-border/40 overflow-hidden overflow-x-auto">
              <Table class="table-fixed w-full min-w-[600px]">
                <TableHeader>
                  <TableRow class="border-b border-border/40 hover:bg-transparent">
                    <!-- Columna # (ID con link) -->
                    <TableHead
                      v-if="showIdColumn"
                      class="h-8 w-[60px] px-3 text-left align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 bg-table-head"
                    >
                      #
                    </TableHead>
                    <!-- Columna Nombre si no hay attributes ni pivot columns -->
                    <TableHead
                      v-if="!hasAttributeColumns && pivotColumns.length === 0"
                      class="h-8 px-3 text-left align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 bg-table-head w-[200px] min-w-[200px]"
                    >
                      {{ $t('nadota.common.name') }}
                    </TableHead>
                    <!-- Attribute Columns -->
                    <TableHead
                      v-for="column in columns"
                      :key="column.id"
                      class="h-8 px-3 text-left align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 bg-table-head w-[200px] min-w-[200px]"
                    >
                      {{ $t(column.label) }}
                    </TableHead>
                    <!-- Pivot Columns Headers -->
                    <TableHead
                      v-for="pivotCol in pivotColumns"
                      :key="pivotCol.id"
                      class="h-8 px-3 text-left align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 bg-table-head w-[200px] min-w-[200px]"
                    >
                      {{ $t(pivotCol.label) }}
                    </TableHead>
                    <TableHead
                      v-if="showActionsColumn"
                      class="h-8 px-3 text-right align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 w-[70px] bg-table-head"
                    >
                      {{ $t('nadota.common.actions') }}
                    </TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody class="[&_tr:last-child]:border-b-0">
                  <TableRow
                    v-for="(item, index) in items"
                    :key="item.id ?? index"
                    class="group border-b border-border/40 transition-colors hover:bg-secondary/30"
                    :class="{ 'opacity-50': item.deletedAt }"
                  >
                    <!-- Columna # (ID con link) -->
                    <TableCell v-if="showIdColumn" class="px-3 py-2 w-[60px]">
                      <RouterLink
                        v-if="getItemRoute(item)"
                        :to="getItemRoute(item)!"
                        class="inline-flex items-center gap-1.5 text-foreground hover:text-foreground/80 transition-colors"
                      >
                        <span class="hover:underline text-xs font-medium">{{ item.id }}</span>
                        <ExternalLink class="h-3 w-3 text-primary" />
                      </RouterLink>
                      <span v-else class="text-xs font-medium text-foreground">{{ item.id }}</span>
                    </TableCell>

                    <!-- Columna Nombre si no hay attributes ni pivot columns -->
                    <TableCell
                      v-if="!hasAttributeColumns && pivotColumns.length === 0"
                      class="px-3 py-2 text-sm whitespace-normal align-top w-[200px] min-w-[200px] overflow-hidden"
                    >
                      <RouterLink
                        v-if="getItemRoute(item)"
                        :to="getItemRoute(item)!"
                        class="text-foreground hover:text-foreground/80 transition-colors"
                      >
                        <span class="hover:underline">{{ getItemLabel(item) }}</span>
                      </RouterLink>
                      <span v-else class="text-foreground">{{ getItemLabel(item) }}</span>
                    </TableCell>

                    <!-- Dynamic Columns (Attribute Columns) -->
                    <TableCell
                      v-for="column in columns"
                      :key="`${item.id ?? index}-${column.id}`"
                      class="px-3 py-2 text-sm whitespace-normal align-top w-[200px] min-w-[200px] overflow-hidden"
                    >
                      <component
                        :is="getFieldComponent(column.type)"
                        :field="buildFieldConfig(column, item)"
                        :item="{ [column.key]: getAttributeValue(item, column.key) }"
                      />
                    </TableCell>

                    <!-- Pivot Columns -->
                    <TableCell
                      v-for="pivotCol in pivotColumns"
                      :key="`${item.id ?? index}-pivot-${pivotCol.id}`"
                      class="px-3 py-2 text-sm whitespace-normal align-top w-[200px] min-w-[200px] overflow-hidden"
                    >
                      <component
                        :is="getFieldComponent(pivotCol.type)"
                        :field="buildPivotFieldConfig(pivotCol, item)"
                        :item="{ [pivotCol.key]: getPivotValue(item, pivotCol.key) }"
                      />
                    </TableCell>

                    <!-- Actions Column -->
                    <TableCell v-if="showActionsColumn" class="px-3 py-2 text-right">
                      <Button
                        v-if="canDetach(item)"
                        variant="ghost"
                        size="icon"
                        class="h-7 w-7 opacity-60 group-hover:opacity-100 text-destructive hover:text-destructive hover:bg-destructive/10 transition-all"
                        :disabled="isDetaching"
                        @click="openDetachDialog(item)"
                        :title="$t('nadota.nadotaUnlink')"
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

              <!-- Pagination -->
              <PaginationApp
                :master-key="paginationKey"
                :refetch="refetch"
                :is-fetching="isFetching"
              />
            </div>
          </template>
        </CardContent>
      </CollapsibleContent>
    </Collapsible>

    <!-- Attach Dialog -->
    <AttachDialog
      :open="attachDialogOpen"
      :urls="attachmentUrls"
      :field-key="field.key"
      :parent-id="parentId"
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
      <AlertDialogContent class="border-border/40">
        <AlertDialogHeader>
          <AlertDialogTitle class="text-base">{{ $t('nadota.nadotaUnlinkElement') }}</AlertDialogTitle>
          <AlertDialogDescription class="text-sm text-muted-foreground">
            {{
              $t('nadota.nadotaUnlinkConfirmMessage', {
                name: itemToDetach ? getItemLabel(itemToDetach) : '',
              })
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
  </Card>
</template>
