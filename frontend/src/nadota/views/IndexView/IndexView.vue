<script setup lang="ts" generic="T extends { id: string | number }">
import { computed, ref, toValue, watch, markRaw, onActivated, type MaybeRefOrGetter, type Component } from 'vue'
import { useI18n } from 'vue-i18n'
import { useEventListener, useResizeObserver } from '@vueuse/core'

import { useIndex } from '@/modules/nadota'
import type { IndexViewConfig, TableAction, TrashedFilter } from '@/modules/nadota'
import type {
  ApiAction,
  ExecuteActionPayload,
  ActionResponse,
} from '@/modules/nadota/types/ActionTypes'
import type { BaseRepository } from '@/modules/nadota/interfaces'
import type { DynamicFiltersConfig, FiltersObject } from '@/modules/nadota/filters'
import { Table, TableBody } from '@/modules/nadota/ui/table'
import PaginationApp from '@/modules/nadota/components/pagination/PaginationApp.vue'
import { Skeleton } from '@/modules/nadota/ui/skeleton'
import { toast } from 'vue-sonner'
import {
  Play,
  Send,
  Download,
  Upload,
  Trash2,
  RefreshCw,
  Mail,
  FileText,
  Settings,
  Zap,
  type LucideIcon,
} from 'lucide-vue-next'

// Composables locales
import { useIndexSort } from '@/modules/nadota'
import { useIndexActions } from '@/modules/nadota'
import { useIndexSelection } from '@/modules/nadota'
import { usePagination } from '../../composables/utilities/usePagination'
import { useIndexPolling } from './composables/useIndexPolling'

// Componentes locales
import IndexBulkActions from './components/IndexBulkActions.vue'
import { bulkApiActions, rowApiActions } from './apiActionLists'
import IndexActionConfirmDialog from './components/IndexActionConfirmDialog.vue'
import IndexActionFormDialog from './components/IndexActionFormDialog.vue'
import IndexTableHeader from './components/IndexTableHeader.vue'
import IndexTableHeaderRow from './components/IndexTableHeaderRow.vue'
import IndexTableRow from './components/IndexTableRow.vue'
import IndexEmptyState from './components/IndexEmptyState.vue'
import { errorsWithLabels } from '@/modules/nadota/utils/messageWithLabel'
import { notifyActionFailure } from '@/modules/nadota/utils/actionError'

const { t } = useI18n()

/**
 * Helper para traducir con fallback
 * Si la key existe en i18n, traduce; si no, retorna el valor original
 */
function translateLabel(value: string | undefined | null): string {
  if (!value) return ''
  // t() retorna la traducción si existe, o la key si no existe
  return t(value)
}

/**
 * Configuración de API Actions para IndexView
 */
interface IndexApiActionsConfig {
  /**
   * Si las API actions están habilitadas
   */
  enabled: boolean

  /**
   * Acciones cargadas de la API
   */
  actions: ApiAction[]

  /**
   * Si está cargando las acciones
   */
  isLoading?: boolean

  /**
   * Si está ejecutando una acción
   */
  isExecuting?: boolean

  /**
   * Función para ejecutar una acción
   */
  executeAction: (actionKey: string, payload: ExecuteActionPayload) => Promise<ActionResponse>
}

/**
 * Props del IndexView
 */
interface Props<T extends { id: string | number }> {
  /**
   * Repository para obtener los datos
   */
  repository: Required<Pick<BaseRepository<T>, 'index' | 'queryKey' | 'modelKey'>>

  /**
   * Configuración de la vista
   * Ahora type-safe con el tipo genérico T
   */
  config: MaybeRefOrGetter<IndexViewConfig<T>>

  /**
   * Parámetros adicionales para la query
   */
  params?: MaybeRefOrGetter<Record<string, never>>

  /**
   * Configuración de filtros dinámicos
   */
  filtersConfig?: MaybeRefOrGetter<DynamicFiltersConfig | null | undefined>

  /**
   * Filtros aplicados (v-model)
   */
  filters?: MaybeRefOrGetter<FiltersObject>

  /**
   * Configuración de API Actions (opcional)
   * Si se proporciona, se mostrarán las acciones de la API
   */
  apiActions?: IndexApiActionsConfig

  /**
   * Si se puede exportar
   */
  canExport?: boolean

  /**
   * Si está exportando
   */
  isExporting?: boolean

  /**
   * Intervalo de polling en segundos (si es > 0, habilita polling)
   */
  pollingInterval?: number
}

interface Emits {
  (e: 'update:filters', value: FiltersObject): void
  (e: 'export'): void
}

const props = defineProps<Props<T>>()
const emit = defineEmits<Emits>()

// Configuración reactiva
const viewConfig = computed(() => toValue(props.config))

// Repository reactivo - se actualiza cuando cambia el prop
const repository = computed(() => props.repository)

// Search config
const searchConfig = computed(() => viewConfig.value.search)
const isSearchEnabled = computed(() => searchConfig.value?.enabled !== false)
const searchKey = computed(() => searchConfig.value?.key || 'search')

// Search query
const searchQuery = ref('')

// Filtros dinámicos
const filtersConfig = computed(() => toValue(props.filtersConfig))
const localFilters = ref<FiltersObject>(toValue(props.filters) || {})

// ============================================
// Soft deletes (withTrashed)
// ============================================
const softDeletesConfig = computed(() => viewConfig.value.softDeletes)
const softDeletesEnabled = computed(() => softDeletesConfig.value?.enabled === true)
const trashedParamKey = computed(() => softDeletesConfig.value?.paramKey || 'withTrashed')

// Estado del filtro de eliminados (activos por defecto)
const trashedFilter = ref<TrashedFilter>(softDeletesConfig.value?.defaultValue || 'without')

// Sincronizar filtros externos
watch(
  () => props.filters,
  (newValue) => {
    if (newValue && JSON.stringify(newValue) !== JSON.stringify(localFilters.value)) {
      localFilters.value = { ...toValue(newValue) }
    }
  },
  { deep: true },
)

// Resetear filtros cuando cambia la configuración de filtros (cambio de recurso/vista)
watch(filtersConfig, () => {
  localFilters.value = {}
  searchQuery.value = ''
  trashedFilter.value = softDeletesConfig.value?.defaultValue || 'without'
})

// Emitir cambios de filtros
watch(
  localFilters,
  (newValue) => {
    emit('update:filters', newValue)
  },
  { deep: true },
)

// Detectar si hay filtros o búsqueda activos
const hasActiveFilters = computed(() => {
  // Verificar si hay búsqueda activa
  if (searchQuery.value && searchQuery.value.trim() !== '') {
    return true
  }
  // Verificar si hay filtros activos
  const filterValues = Object.values(localFilters.value)
  return filterValues.some((value) => {
    if (value === null || value === undefined || value === '') return false
    if (Array.isArray(value) && value.length === 0) return false
    return true
  })
})

// Composable de ordenamiento
const { sortState, sortParams, toggleSort } = useIndexSort({ initialSort: viewConfig.value.initialSort })

// Parámetros combinados (user params + sort + search + filters)
const combinedParams = computed(() => {
  const userParams = toValue(props.params) || {}

  // Solo incluir search si está habilitado y tiene valor
  const searchParams =
    isSearchEnabled.value && searchQuery.value ? { [searchKey.value]: searchQuery.value } : {}

  // Incluir withTrashed solo si soft deletes está habilitado y no es el default (activos)
  const trashedParams =
    softDeletesEnabled.value && trashedFilter.value !== 'without'
      ? { [trashedParamKey.value]: trashedFilter.value }
      : {}

  return {
    ...userParams,
    ...sortParams.value,
    ...localFilters.value,
    ...searchParams,
    ...trashedParams,
  }
})

// Obtener datos con useIndex - usar repository computed para reactividad
const { items, isLoading, isFetching, refetch } = useIndex<T>(repository, {
  params: combinedParams,
  paginationOptions: { page: 1, perPage: viewConfig.value.perPage ?? 15 },
  queryOptions: {
    refetchOnMount: 'always',
  },
})

// Refetch al volver al index desde keep-alive (ej: crear/editar y volver)
onActivated(() => refetch())

// Clave de paginación
const paginationKey = computed(() => props.repository.modelKey())

// Acceso a usePagination para resetear página
const { setPage } = usePagination(paginationKey)

// Resetear página a 1 cuando cambien filtros, búsqueda, sort o el filtro de eliminados
watch(
  [() => localFilters.value, searchQuery, () => sortParams.value, trashedFilter],
  () => {
    setPage(1)
  },
  { deep: true },
)

// ============================================
// Polling
// ============================================

const pollingEnabled = computed(() => {
  return props.pollingInterval && props.pollingInterval > 0
})

// Inicializar polling solo si está habilitado (usando IIFE)
const polling = (() => {
  if (!props.pollingInterval || props.pollingInterval <= 0) {
    return null
  }
  return useIndexPolling({
    interval: props.pollingInterval,
    onPoll: () => {
      void refetch()
    },
    enabled: true,
  })
})()

// Estado del polling para pasar al header
const pollingState = computed(() => {
  if (!polling || !pollingEnabled.value) return undefined

  return {
    enabled: true,
    isPaused: polling.isPaused.value,
    secondsRemaining: polling.secondsRemaining.value,
    totalSeconds: polling.totalSeconds.value,
    isFetching: isFetching.value,
  }
})

// ============================================
// Columnas tapadas por la ⋮ sticky
// ============================================

// El scrollport es el div raíz de <Table>. Mientras quede contenido a su derecha, la columna ⋮
// (sticky) pinta una sombra (STICKY_EDGE_SHADOW) para que se note que tapa columnas.
const tableRef = ref<{ $el: HTMLElement } | null>(null)
const tableContainer = computed(() => tableRef.value?.$el)
const overflowRight = ref(false)

function updateOverflowRight() {
  const el = tableContainer.value
  overflowRight.value = !!el && el.scrollLeft + el.clientWidth < el.scrollWidth - 1
}

useEventListener(tableContainer, 'scroll', updateOverflowRight, { passive: true })
// El <table> también: su ancho cambia al llegar los datos sin que el contenedor cambie de tamaño
useResizeObserver(
  () => [tableContainer.value, tableContainer.value?.firstElementChild as HTMLElement | undefined],
  updateOverflowRight,
)

// Composable de selección
const selectionEnabled = computed(() => viewConfig.value.selectable === true)
const {
  selectedItems,
  selectedCount,
  allSelected,
  someSelected,
  isSelected,
  toggleSelection,
  toggleAll,
  clearSelection,
} = useIndexSelection(items, selectionEnabled)

// Composable de actions (ahora type-safe con T)
const {
  loadingActions,
  confirmationState,
  executeAction,
  confirmAction,
  cancelAction,
  executeBulkAction,
} = useIndexActions<T>()

/**
 * Handler de click en fila
 */
function handleRowClick(item: T) {
  if (viewConfig.value.onRowClick) {
    viewConfig.value.onRowClick(item)
  }
}

/**
 * Handler de bulk action con auto-limpieza de selección
 */
async function handleBulkAction(action: TableAction<T>, selectedItemsParam: T[]) {
  // Validar que los items seleccionados aún existen en la lista actual
  const currentIds = new Set(items.value.map((item) => item.id))
  const validItems = selectedItemsParam.filter((item) => currentIds.has(item.id))

  // Si algunos items ya no existen, notificar al usuario
  if (validItems.length !== selectedItemsParam.length) {
    const removedCount = selectedItemsParam.length - validItems.length
    toast.warning(t('nadota.someItemsNoLongerAvailable'), {
      description: `${removedCount} ${removedCount === 1 ? t('nadota.itemModifiedOrDeleted') : t('nadota.itemsModifiedOrDeleted')}`,
    })
  }

  // Si no quedan items válidos, abortar
  if (validItems.length === 0) {
    toast.error(t('nadota.noValidItemsToProcess'), {
      description: t('nadota.selectedItemsNoLongerAvailable'),
    })
    clearSelection()
    return
  }

  try {
    // Ejecutar con solo los items válidos
    await executeBulkAction(action, validItems)
    // Limpiar selección solo después de éxito
    clearSelection()
  } catch (error) {
    // Si hay error, no limpiar selección (usuario puede querer reintentar)
    console.error('Bulk action failed:', error)
  }
}

// ============================================
// API Actions State
// ============================================

/**
 * Acción API activa (para el dialog)
 */
const activeApiAction = ref<ApiAction | null>(null)

/**
 * Items seleccionados para la acción API
 */
const apiActionTargetItems = ref<T[]>([])

/**
 * Si el dialog de API action está abierto
 */
const apiActionDialogOpen = ref(false)

/**
 * Datos del formulario de la acción API
 */
const apiActionFormData = ref<Record<string, unknown>>({})

/**
 * Errores de validación del formulario
 */
const apiActionFormErrors = ref<Record<string, string[]>>({})

/**
 * Abrir el dialog para una acción API
 */
function openApiActionDialog(action: ApiAction, targetItems: T[]) {
  activeApiAction.value = action
  apiActionTargetItems.value = targetItems
  // Inicializar form data con valores por defecto
  apiActionFormData.value = action.fields.reduce(
    (acc, field) => {
      acc[field.attribute] = field.default ?? null
      return acc
    },
    {} as Record<string, unknown>,
  )
  apiActionFormErrors.value = {}
  apiActionDialogOpen.value = true
}

/**
 * Cerrar el dialog de API action
 */
function closeApiActionDialog() {
  apiActionDialogOpen.value = false
  setTimeout(() => {
    activeApiAction.value = null
    apiActionTargetItems.value = []
    apiActionFormData.value = {}
    apiActionFormErrors.value = {}
  }, 200)
}

/**
 * Ejecutar la acción API activa
 */
async function executeApiAction() {
  if (!activeApiAction.value || !props.apiActions) return

  try {
    const resourceIds = apiActionTargetItems.value.map((item) => item.id)
    const payload: ExecuteActionPayload = {
      resources: resourceIds,
      ...apiActionFormData.value,
    }

    const response = await props.apiActions.executeAction(activeApiAction.value.key, payload)

    // Si no es error, cerrar el dialog y refrescar
    if (response.type !== 'danger') {
      closeApiActionDialog()
      clearSelection()
      refetch()
    }
  } catch (error) {
    // Un 422 con errors: cada uno en su campo del dialog
    const axiosError = (error && typeof error === 'object' ? error : {}) as {
      response?: { status?: number; data?: { errors?: Record<string, string[]> } }
    }
    if (axiosError.response?.status === 422 && axiosError.response?.data?.errors) {
      // G10: el backend nombra el atributo; el dialog muestra la etiqueta del field
      const actionFields = activeApiAction.value?.fields ?? []
      apiActionFormErrors.value = errorsWithLabels(axiosError.response.data.errors, (attribute) => {
        const label = actionFields.find((field) => field.attribute === attribute)?.label
        return label ? translateLabel(label) : ''
      })
    } else {
      // Cualquier otro fallo (403, 404, 500, red): el message del servidor; el dialog sigue abierto
      notifyActionFailure(error, t('nadota.actionError'), t('nadota.unexpectedError'))
    }
  }
}

/**
 * Mapeo de nombres de iconos a componentes de lucide
 */
const ICON_MAP: Record<string, LucideIcon> = {
  play: Play,
  send: Send,
  download: Download,
  upload: Upload,
  trash: Trash2,
  delete: Trash2,
  refresh: RefreshCw,
  mail: Mail,
  email: Mail,
  file: FileText,
  document: FileText,
  settings: Settings,
  default: Zap,
}

/**
 * Obtener icono para una acción de la API
 */
function getActionIcon(action: ApiAction): Component | undefined {
  if (!action.icon) {
    if (action.destructive) {
      return markRaw(Trash2)
    }
    return markRaw(Zap)
  }

  const iconName = action.icon.toLowerCase()
  const icon = ICON_MAP[iconName]

  return icon ? markRaw(icon) : markRaw(Zap)
}

/**
 * Convertir ApiAction a TableAction para row actions
 */
function apiActionToTableAction(apiAction: ApiAction): TableAction<T> {
  const hasFields = apiAction.fields && apiAction.fields.length > 0
  const hasCustomComponent = !!apiAction.component
  const needsDialog = hasFields || apiAction.confirmText !== null || hasCustomComponent

  return {
    id: `api-${apiAction.key}`,
    label: translateLabel(apiAction.name),
    icon: getActionIcon(apiAction),
    variant: apiAction.destructive ? 'destructive' : 'default',
    visible: apiAction.showOnIndex,
    // Si abre un dialog, es silenciosa (no mostrar toast al abrir)
    silent: needsDialog,
    handler: async (item: T | T[]) => {
      const targetItems = Array.isArray(item) ? item : [item]
      if (needsDialog) {
        openApiActionDialog(apiAction, targetItems)
      } else if (props.apiActions) {
        // Ejecutar directamente sin dialog
        const resourceIds = targetItems.map((i) => i.id)
        try {
          await props.apiActions.executeAction(apiAction.key, { resources: resourceIds })
        } catch (error) {
          // En lote avisa runBulkAction; desde una fila nadie (runAction no avisa: las de CRUD lo hacen ellas)
          if (!Array.isArray(item)) {
            notifyActionFailure(error, t('nadota.actionError'), t('nadota.unexpectedError'))
          }
          throw error
        }
        refetch()
      }
    },
  }
}

/**
 * API row actions convertidas a TableAction
 */
const apiRowActions = computed<TableAction<T>[]>(() => {
  if (!props.apiActions?.enabled || !props.apiActions?.actions) return []
  return rowApiActions(props.apiActions.actions).map(apiActionToTableAction)
})

/**
 * API bulk actions convertidas a TableAction (sin las `singleOnly`: solo por fila)
 */
const apiBulkActions = computed<TableAction<T>[]>(() => {
  if (!props.apiActions?.enabled || !props.apiActions?.actions) return []
  return bulkApiActions(props.apiActions.actions).map(apiActionToTableAction)
})

/**
 * Todas las row actions combinadas (config + API)
 */
const allRowActions = computed<TableAction<T>[]>(() => {
  const configActions = viewConfig.value.rowActions || []
  return [...configActions, ...apiRowActions.value]
})

/**
 * Todas las bulk actions combinadas (config + API)
 */
const allBulkActions = computed<TableAction<T>[]>(() => {
  const configActions = viewConfig.value.bulkActions || []
  return [...configActions, ...apiBulkActions.value]
})
</script>

<template>
  <div class="flex flex-col h-full gap-1">
    <!-- Bulk Actions Bar -->
    <IndexBulkActions
      v-if="allBulkActions.length > 0"
      :selected-items="selectedItems"
      :selected-count="selectedCount"
      :actions="allBulkActions"
      :loading-actions="loadingActions"
      @execute="handleBulkAction"
      @clear="clearSelection"
    />

    <!-- Table Header (Search & Filters) -->
    <IndexTableHeader
      v-model="searchQuery"
      :search-enabled="isSearchEnabled"
      :search-placeholder="searchConfig?.placeholder"
      :filters-config="filtersConfig"
      :filters="localFilters"
      :can-export="props.canExport"
      :is-exporting="props.isExporting"
      :polling="pollingState"
      :soft-deletes-enabled="softDeletesEnabled"
      :trashed-filter="trashedFilter"
      @update:filters="localFilters = $event"
      @update:trashed-filter="trashedFilter = $event"
      @export="emit('export')"
      @polling-toggle="polling?.toggle()"
      @polling-now="polling?.pollNow()"
    >
      <template v-if="$slots['header-actions']" #actions>
        <slot name="header-actions" />
      </template>
    </IndexTableHeader>

    <!-- Loader -->
    <div
      v-if="isLoading && viewConfig.showLoader !== false"
      class="bg-card shadow-sm rounded-lg p-4 space-y-2"
    >
      <Skeleton v-for="i in 6" :key="i" class="h-9 w-full rounded-sm" />
    </div>

    <!-- Tabla: alta según su contenido; si no cabe, se encoge (min-h-0) y scrollea dentro del
         contenedor del propio <Table>, que es el scrollport del que depende el sticky del thead -->
    <div v-else class="flex flex-col min-h-0 overflow-hidden relative bg-card shadow-sm rounded-lg">
      <Table
        ref="tableRef"
        class="relative"
        container-class="min-h-0 group/table"
        :data-overflow-right="overflowRight"
      >
        <!-- Header -->
        <IndexTableHeaderRow
          :columns="viewConfig.columns"
          :selectable="viewConfig.selectable"
          :show-select-all="viewConfig.showSelectAll"
          :has-actions="allRowActions.length > 0"
          :all-selected="allSelected"
          :some-selected="someSelected"
          :sort-state="sortState"
          :sticky-header="viewConfig.stickyHeader !== false"
          @toggle-all="toggleAll"
          @toggle-sort="toggleSort"
        />

        <!-- Body -->
        <TableBody class="[&_tr:last-child]:border-b-0 border-muted">
          <!-- Filas de datos -->
          <IndexTableRow
            v-for="item in items"
            :key="item.id"
            :item="item"
            :columns="viewConfig.columns"
            :selectable="viewConfig.selectable"
            :selected="isSelected(item.id)"
            :actions="allRowActions"
            :clickable="!!viewConfig.onRowClick"
            :loading-actions="loadingActions"
            @click="handleRowClick"
            @toggle-selection="toggleSelection"
            @execute-action="executeAction"
          />

          <!-- Empty state -->
          <IndexEmptyState
            v-if="items.length === 0"
            :message="viewConfig.emptyMessage"
            :columns-count="viewConfig.columns.length"
            :has-checkbox="viewConfig.selectable"
            :has-actions="allRowActions.length > 0"
            :has-active-filters="hasActiveFilters"
          />
        </TableBody>
      </Table>
    </div>

    <!-- Paginación -->
    <div
      v-if="viewConfig.showPagination !== false && items.length > 0"
      class="shrink-0 bg-card shadow-sm rounded-lg"
    >
      <PaginationApp
        :master-key="paginationKey"
        :per-page-options="viewConfig.perPageOptions"
        :refetch="refetch"
        :is-fetching="isFetching"
      />
    </div>

    <!-- Indicador de fetching -->
    <div
      v-if="isFetching && !isLoading"
      class="absolute top-3 right-3 bg-card/90 backdrop-blur-sm px-3 py-1.5 rounded-md border border-border/30 shadow-sm"
    >
      <span class="text-xs text-muted-foreground font-medium">Actualizando...</span>
    </div>

    <!-- Confirmation Dialog (for CRUD actions) -->
    <IndexActionConfirmDialog
      v-model:open="confirmationState.open"
      :title="confirmationState.title"
      :description="confirmationState.description"
      :confirm-text="confirmationState.confirmText"
      :cancel-text="confirmationState.cancelText"
      :variant="confirmationState.action?.variant === 'destructive' ? 'destructive' : 'default'"
      :loading="confirmationState.loading"
      @confirm="confirmAction"
      @cancel="cancelAction"
    />

    <!-- API Action Form Dialog -->
    <IndexActionFormDialog
      v-model:open="apiActionDialogOpen"
      v-model:model-value="apiActionFormData"
      :action="activeApiAction"
      :errors="apiActionFormErrors"
      :loading="apiActions?.isExecuting"
      :selected-count="apiActionTargetItems.length"
      :selected-items="apiActionTargetItems"
      @confirm="executeApiAction"
      @cancel="closeApiActionDialog"
    />
  </div>
</template>
