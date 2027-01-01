<script setup lang="ts" generic="T extends { id: string | number }">
import { computed, toValue, ref, watch, onActivated, onBeforeUnmount, type MaybeRefOrGetter, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ShowViewConfig, ShowAction, ShowFieldConfig } from '@/modules/nadota'
import type { ShowSection as ShowSectionConfig } from '@/modules/nadota/types/ShowViewConfig'
import { FieldType } from '@/modules/nadota'
import type {
  ApiAction,
  ExecuteActionPayload,
  ActionResponse,
} from '@/modules/nadota/types/ActionTypes'
import type { BaseRepository } from '../../interfaces'
import { useDependencies } from '@/modules/nadota/composables/useDependencies'
import { Skeleton } from '@/modules/nadota/ui/skeleton'
import { Card, CardContent } from '@/modules/nadota/ui/card'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/modules/nadota/ui/collapsible'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/modules/nadota/ui/sheet'
import { useUserPreferences } from '@/modules/nadota/composables/utilities/useUserPreferences'
import {
  History,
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
  ChevronDown,
  type LucideIcon,
} from 'lucide-vue-next'
import { markRaw, type Component } from 'vue'

// Composables locales
import { useShow } from '@/modules/nadota'
import { useShowActions } from '@/modules/nadota'
import { useShowCrudActions } from '@/modules/nadota'
import { useFieldLoader, FieldMode } from '@/modules/nadota'

// Componentes locales
import ShowHeader from './components/ShowHeader.vue'
import ShowSection from './components/ShowSection.vue'
import ShowField from './components/ShowField.vue'
import ShowActionConfirmDialog from './components/ShowActionConfirmDialog.vue'
import ShowActionFormDialog from './components/ShowActionFormDialog.vue'
import { apiActionDialogFailure } from '@/modules/nadota/utils/apiActionFailure'
import { notifyActionFailure } from '@/modules/nadota/utils/actionError'
import ShowPaginatedRelation from './components/ShowPaginatedRelation.vue'
import ShowActionEvents from './components/ShowActionEvents.vue'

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


// Field loader para campos show (usado para customComponents below)
const { loadField } = useFieldLoader({ defaultMode: FieldMode.SHOW })

/**
 * Emits del ShowView
 */
const emit = defineEmits<{
  /**
   * Emitido cuando el item se carga exitosamente
   */
  (e: 'loaded', item: T): void

  /**
   * Emitido cuando el título se computa (útil para breadcrumbs)
   */
  (e: 'titleResolved', title: string): void
}>()

/**
 * Configuración de API Actions
 */
interface ApiActionsConfig {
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

  /**
   * Volver a pedir una acción al abrir su dialog: sus fields traen el estado del registro como default,
   * y los de la carga de la ficha pueden ser viejos. `null` si el servidor ya no la ofrece.
   */
  refreshAction?: (actionKey: string) => Promise<ApiAction | null>
}

/**
 * Props del ShowView
 */
interface Props<T extends { id: string | number }> {
  /**
   * Repository para obtener los datos
   * Opcionalmente puede incluir delete, restore, forceDelete para CRUD actions
   */
  repository: Required<Pick<BaseRepository<T>, 'show' | 'queryKey' | 'modelKey'>> &
    Partial<Pick<BaseRepository<T>, 'delete' | 'restore' | 'forceDelete'>>

  /**
   * ID del recurso a mostrar
   */
  resourceId: string | number

  /**
   * Configuración de la vista
   */
  config: MaybeRefOrGetter<ShowViewConfig<T>>

  /**
   * Parámetros adicionales para la query
   */
  params?: MaybeRefOrGetter<Record<string, never>>

  /**
   * Configuración de API Actions (opcional)
   * Si se proporciona, se mostrarán las acciones de la API
   */
  apiActions?: ApiActionsConfig
}

const props = defineProps<Props<T>>()

// Configuración reactiva
const viewConfig = computed(() => toValue(props.config))

// Ref para el item (necesario para useShowCrudActions)
// Sin el cast, `ref` desenvuelve T (UnwrapRef<T>) y deja de ser `Ref<T | undefined>`
const itemRef = ref<T | undefined>(undefined) as Ref<T | undefined>

// Obtener datos con useShow
const showQuery = useShow<T>(
  computed(() => props.resourceId),
  props.repository,
  {
    params: computed(() => toValue(props.params) || {}),
    queryOptions: {
      // Siempre traer datos frescos al entrar al detail (sin cache)
      refetchOnMount: 'always',
      // staleTime 0: los datos se consideran obsoletos de inmediato
      staleTime: 0,
      // gcTime 0: al desmontar (ej: ir a editar) se elimina la entrada de
      // cache, así al regresar se muestra el loader y se vuelve a pedir,
      // evitando que se renderice el valor anterior mientras refetchea.
      gcTime: 0,
    },
  },
)

const { isLoading, isFetching, isError, error, refetch } = showQuery

// Refetch al volver al show desde keep-alive (ej: editar y volver)
onActivated(() => refetch())

/**
 * Detectar si el error es un 404 (recurso no encontrado)
 */
const is404Error = computed(() => {
  if (!error.value) return false
  const axiosError = error.value as { response?: { status?: number } }
  return axiosError.response?.status === 404
})

/**
 * Mensaje de error apropiado según el tipo
 */
const errorMessage = computed(() => {
  if (is404Error.value) {
    return t('nadota.resourceNotFound')
  }
  return error.value?.message || t('nadota.errorLoadingDataShow')
})

// Mantener el item actualizado
// useShow selects response.data which is ApiResponse<T>, so .data contains the actual item
const item = computed(() => showQuery.data.value?.data)
watch(
  item,
  (data) => {
    if (data) itemRef.value = data as T
  },
  { immediate: true },
)

/**
 * Permisos de campos (attach/detach por relación)
 * Viene de la respuesta de la API en data.permissions.fields
 */
const fieldPermissions = computed<Record<string, { attach?: boolean; detach?: boolean }>>(() => {
  const response = showQuery.data.value as any
  return response?.data?.permissions?.fields || {}
})

// Composable de actions
const { loadingActions, confirmationState, executeAction, confirmAction, cancelAction } =
  useShowActions<T>()

// Composable de CRUD actions (genera acciones basadas en repository)
const { crudActions } = useShowCrudActions<T>({
  repository: computed(() => props.repository),
  item: itemRef,
  config: viewConfig,
  refetch,
})

// ============================================
// API Actions State
// ============================================

/**
 * Acción API activa (para el dialog)
 */
const activeApiAction = ref<ApiAction | null>(null)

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
 * Si el dialog espera los campos al día (`refreshAction`)
 */
const apiActionPreparing = ref(false)

/** Cada apertura, cada cierre y salir de la ficha: lo que llega de una apertura anterior se descarta. */
let apiActionTurn = 0
onBeforeUnmount(() => apiActionTurn++)

/**
 * Poner la acción en el dialog, con sus campos en el valor por defecto
 */
function setApiAction(action: ApiAction) {
  activeApiAction.value = action
  apiActionFormData.value = action.fields.reduce(
    (acc, field) => {
      acc[field.attribute] = field.default ?? null
      return acc
    },
    {} as Record<string, unknown>,
  )
}

/**
 * Abrir el dialog para una acción API. Con campos, los pide otra vez antes de mostrarlos: guardar los
 * de la carga de la ficha pisaría lo que otra persona cambió después. Si no llegan, avisa y cierra.
 */
async function openApiActionDialog(action: ApiAction) {
  const turn = ++apiActionTurn
  const refreshAction = action.fields?.length ? props.apiActions?.refreshAction : undefined

  setApiAction(action)
  apiActionFormErrors.value = {}
  apiActionPreparing.value = refreshAction !== undefined
  apiActionDialogOpen.value = true
  if (!refreshAction) return

  try {
    const fresh = await refreshAction(action.key)
    if (turn !== apiActionTurn) return
    if (!fresh) throw new Error(t('nadota.actionNoLongerAvailable'))
    setApiAction(fresh)
    apiActionPreparing.value = false
  } catch (error) {
    if (turn !== apiActionTurn) return
    closeApiActionDialog()
    notifyActionFailure(error, t('nadota.errorIn', { action: translateLabel(action.name) }), t('nadota.unexpectedError'))
  }
}

/**
 * Cerrar el dialog de API action
 */
function closeApiActionDialog() {
  const turn = ++apiActionTurn
  apiActionDialogOpen.value = false
  setTimeout(() => {
    if (turn !== apiActionTurn) return
    activeApiAction.value = null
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
    const payload = {
      resources: [props.resourceId],
      ...apiActionFormData.value,
    }

    const response = await props.apiActions.executeAction(activeApiAction.value.key, payload)

    // Si no es error, cerrar el dialog
    if (response.type !== 'danger') {
      closeApiActionDialog()
      // Refrescar los datos
      refetch()
    }
  } catch (error) {
    // Un 422 con errors: cada uno en su campo del dialog; cualquier otro fallo avisa con el message
    // del servidor. El dialog sigue abierto.
    const fieldErrors = apiActionDialogFailure(error, activeApiAction.value?.fields ?? [], translateLabel, {
      title: t('nadota.actionError'),
      fallback: t('nadota.unexpectedError'),
    })
    if (fieldErrors) apiActionFormErrors.value = fieldErrors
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
  history: History,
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
 * Convertir ApiAction a ShowAction para el header
 */
function apiActionToShowAction(apiAction: ApiAction): ShowAction<T> {
  const hasFields = apiAction.fields && apiAction.fields.length > 0
  const hasCustomComponent = !!apiAction.component
  const needsDialog = hasFields || apiAction.confirmText !== null || hasCustomComponent

  return {
    id: `api-${apiAction.key}`,
    label: translateLabel(apiAction.name),
    icon: getActionIcon(apiAction),
    variant: apiAction.destructive ? 'destructive' : 'outline',
    visible: apiAction.showOnDetail,
    // Si abre un dialog, es silenciosa (no mostrar toast al abrir)
    silent: needsDialog,
    handler: async () => {
      if (needsDialog) {
        await openApiActionDialog(apiAction)
      } else if (props.apiActions) {
        // Ejecutar directamente sin dialog
        await props.apiActions.executeAction(apiAction.key, {
          resources: [props.resourceId],
        })
        refetch()
      }
    },
  }
}

/**
 * Acciones de la API convertidas a ShowAction
 */
const apiActionsAsShowActions = computed<ShowAction<T>[]>(() => {
  if (!props.apiActions?.enabled || !props.apiActions?.actions) return []
  return props.apiActions.actions.filter((action) => action.showOnDetail).map(apiActionToShowAction)
})

/**
 * Todas las acciones combinadas (CRUD + config + API + History)
 */
const allActions = computed<ShowAction<T>[]>(() => {
  const configActions = viewConfig.value.actions || []
  const actions = [...crudActions.value, ...configActions, ...apiActionsAsShowActions.value]

  // Agregar acción de historial al final si existe
  if (historyAction.value) {
    actions.push(historyAction.value)
  }

  return actions
})

/**
 * Todos los campos (pueden venir de config, del item via adapter, o de las secciones)
 * Este computed se usa para el sistema de dependencias
 */
const allFields = computed(() => {
  // Si hay fieldsAdapter, usarlo para extraer campos del item
  if (viewConfig.value.fieldsAdapter && item.value) {
    return viewConfig.value.fieldsAdapter(item.value)
  }

  // Si hay campos estáticos, usarlos
  if (viewConfig.value.fields && viewConfig.value.fields.length > 0) {
    return viewConfig.value.fields
  }

  // Si hay sectionsAdapter, extraer campos de las secciones
  if (viewConfig.value.sectionsAdapter && item.value) {
    const sections = viewConfig.value.sectionsAdapter(item.value)
    return sections.flatMap((section) => section.fields || [])
  }

  // Si hay secciones estáticas, extraer campos de ellas
  if (viewConfig.value.sections && viewConfig.value.sections.length > 0) {
    return viewConfig.value.sections.flatMap((section) => section.fields || [])
  }

  return []
})

// ============================================================================
// Sistema de Dependencias para ShowView
// ============================================================================

/**
 * Extrae los valores de los campos del item para evaluar dependencias
 * En ShowView, los valores vienen del item cargado (no de un formulario)
 */
const fieldValues = computed(() => {
  const values: Record<string, unknown> = {}

  if (!item.value) return values

  for (const field of allFields.value) {
    // El valor puede estar en field.value (ya extraído por el adapter)
    // o directamente en el item
    if (field.value !== undefined) {
      values[field.key] = field.value
    } else if (item.value && typeof item.value === 'object') {
      const itemObj = item.value as Record<string, unknown>
      values[field.key] = itemObj[field.key]
    }
  }

  return values
})

/**
 * Ref mutable para fieldValues (requerido por useDependencies)
 */
const fieldValuesRef = ref<Record<string, unknown>>({})

/**
 * Campos como FieldConfig para useDependencies
 */
const fieldsAsFieldConfig = computed(() => {
  return allFields.value.map((field) => ({
    ...field,
    id: field.id || field.key,
    label: field.label || field.key,
  }))
})

/**
 * Sistema de dependencias
 */
const {
  initializeFields: initializeDependencies,
  isVisible: isDependencyVisible,
} = useDependencies(fieldsAsFieldConfig, fieldValuesRef, {})

// Sincronizar fieldValues con el ref y re-inicializar dependencias
// IMPORTANTE: Este watcher debe estar DESPUÉS de useDependencies
watch(
  fieldValues,
  (newValues) => {
    fieldValuesRef.value = newValues
    // Re-inicializar dependencias después de actualizar los valores
    initializeDependencies()
  },
  { immediate: true, deep: true },
)

// Inicializar dependencias cuando los campos cambien
watch(allFields, () => {
  initializeDependencies()
})

/**
 * Verifica si un campo es una relación paginada
 */
function isPaginatedRelation(field: ShowFieldConfig): boolean {
  return !!(field.paginatedRelation?.paginated && field.paginatedRelation?.urls?.paginationUrl)
}

/**
 * Verifica si un campo customComponent tiene position "below"
 */
function isCustomComponentBelow(field: ShowFieldConfig): boolean {
  if (field.type !== FieldType.CUSTOM_COMPONENT) return false
  const position = (field.componentProps as Record<string, unknown>)?.position
  return position === 'below'
}

/**
 * Verifica si un campo debe ser visible según sus dependencias
 */
function isFieldVisible(field: ShowFieldConfig): boolean {
  // Si no tiene dependencias de visibilidad, siempre es visible
  if (!field.dependencies?.visibility || field.dependencies.visibility.length === 0) {
    return true
  }
  // Evaluar dependencias
  return isDependencyVisible(field.key)
}

/**
 * Campos normales (excluyendo relaciones paginadas, customComponents below, y campos ocultos por dependencias)
 */
const computedFields = computed(() => {
  return allFields.value.filter(
    (field) =>
      !isPaginatedRelation(field) && !isCustomComponentBelow(field) && isFieldVisible(field),
  )
})

/**
 * Campos customComponent con position="below" (se renderizan fuera del card)
 * También respeta dependencias de visibilidad
 */
const customComponentsBelow = computed<ShowFieldConfig[]>(() => {
  return allFields.value.filter((field) => isCustomComponentBelow(field) && isFieldVisible(field))
})

/**
 * Campos de relaciones paginadas
 * También respeta dependencias de visibilidad
 */
const paginatedRelations = computed<ShowFieldConfig[]>(() => {
  // Primero intentar con paginatedRelationsAdapter
  if (viewConfig.value.paginatedRelationsAdapter && item.value) {
    const relations = viewConfig.value.paginatedRelationsAdapter(item.value)
    return relations.filter((field) => isFieldVisible(field))
  }
  // Si no, filtrar los campos paginados de allFields
  return allFields.value.filter((field) => isPaginatedRelation(field) && isFieldVisible(field))
})

/**
 * Nombre del recurso (para las relaciones paginadas)
 */
const resourceName = computed(() => {
  return props.repository.modelKey?.() || 'resource'
})

/**
 * Scope para persistir preferencias de usuario
 */
const preferenceScope = computed(() => {
  return `show:${resourceName.value}`
})

// ============================================
// Main Card Collapsible
// ============================================

/**
 * Preferencias de usuario para persistir el estado del collapsible
 */
const mainCardPreferences = computed(() => {
  return useUserPreferences(preferenceScope.value)
})

/**
 * Si el card principal es colapsable
 */
const isMainCardCollapsible = computed(
  () =>
    viewConfig.value.mainCardCollapsible === true &&
    // Plegar los detalles solo sirve para llegar a lo que hay debajo; sin nada más, el
    // encabezado «Detalles» con su flecha era ruido (y si quedó guardado plegado, la ficha
    // se veía vacía).
    (viewConfig.value.hasContentBelow === true ||
      customComponentsBelow.value.length > 0 ||
      paginatedRelations.value.length > 0),
)

/**
 * Estado inicial del collapsible (true = abierto)
 */
const getMainCardInitialState = (): boolean => {
  const prefs = mainCardPreferences.value
  if (prefs) {
    const saved = prefs.isSectionCollapsed('main-card')
    if (saved !== undefined) {
      return !saved
    }
  }
  return !viewConfig.value.mainCardDefaultCollapsed
}

/**
 * Estado del collapsible del card principal
 */
const isMainCardOpen = ref(getMainCardInitialState())

/**
 * Persistir cambios del estado del collapsible
 */
watch(isMainCardOpen, (open) => {
  const prefs = mainCardPreferences.value
  if (prefs) {
    prefs.setSectionCollapsed('main-card', !open)
  }
})

/**
 * Título del card principal para el collapsible
 */
const mainCardTitle = computed(() => {
  if (viewConfig.value.mainCardTitle) {
    if (typeof viewConfig.value.mainCardTitle === 'function' && item.value) {
      return viewConfig.value.mainCardTitle(item.value)
    }
    return viewConfig.value.mainCardTitle as string
  }
  return t('nadota.details')
})

/**
 * Título computado
 */
const computedTitle = computed(() => {
  // Primero intentar con titleAdapter
  if (viewConfig.value.titleAdapter && item.value) {
    return viewConfig.value.titleAdapter(item.value)
  }
  // Luego con title
  if (!viewConfig.value.title) return null
  if (typeof viewConfig.value.title === 'function' && item.value) {
    return viewConfig.value.title(item.value)
  }
  return viewConfig.value.title as string
})

// Emitir eventos cuando el item y título cambian
watch(
  item,
  (newItem) => {
    if (newItem) {
      emit('loaded', newItem)
    }
  },
  { immediate: true },
)

watch(
  computedTitle,
  (newTitle) => {
    if (newTitle) {
      emit('titleResolved', newTitle)
    }
  },
  { immediate: true },
)

/**
 * Subtítulo computado
 */
const computedSubtitle = computed(() => {
  if (!viewConfig.value.subtitle) return null
  if (typeof viewConfig.value.subtitle === 'function' && item.value) {
    return viewConfig.value.subtitle(item.value)
  }
  return viewConfig.value.subtitle as string
})

/**
 * Gap classes
 */
const gapClass = computed(() => {
  const gaps = {
    sm: 'gap-3',
    md: 'gap-4',
    lg: 'gap-6',
  }
  return gaps[viewConfig.value.gap || 'md']
})

/**
 * Card width class basado en detailCardWidth
 */
const cardWidthClass = computed(() => {
  const widthMap: Record<string, string> = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '3xl': 'max-w-3xl',
    '4xl': 'max-w-4xl',
    '5xl': 'max-w-5xl',
    '6xl': 'max-w-6xl',
    '7xl': 'max-w-7xl',
    full: 'w-full',
  }

  // Primero intentar con adapter
  let width: string | undefined
  if (viewConfig.value.detailCardWidthAdapter && item.value) {
    width = viewConfig.value.detailCardWidthAdapter(item.value)
  }

  // Si no hay adapter o no retorna valor, usar el valor directo
  if (!width) {
    width = viewConfig.value.detailCardWidth
  }

  // Default a 4xl
  return widthMap[width || '4xl'] || 'max-w-4xl'
})

/**
 * Secciones computadas (pueden venir de config o del item via adapter)
 * Los campos dentro de cada sección se filtran por visibilidad (dependencias)
 */
const computedSections = computed(() => {
  let sections: ShowSectionConfig[] = []

  // Si hay sectionsAdapter, usarlo para extraer secciones del item
  if (viewConfig.value.sectionsAdapter && item.value) {
    sections = viewConfig.value.sectionsAdapter(item.value)
  } else {
    // Si no, usar las secciones estáticas del config
    sections = viewConfig.value.sections || []
  }

  // Filtrar campos de cada sección por visibilidad, relaciones paginadas y custom components below
  return sections
    .map((section) => ({
      ...section,
      fields: (section.fields || []).filter(
        (field) =>
          !isPaginatedRelation(field) && !isCustomComponentBelow(field) && isFieldVisible(field),
      ),
    }))
    .filter((section) => section.fields.length > 0) // Excluir secciones vacías
})

/**
 * Determina si usar secciones o campos planos
 */
const useSections = computed(() => {
  return computedSections.value.length > 0
})

/**
 * URL de action events (historial de cambios)
 */
const actionEventsUrl = computed<string | null>(() => {
  // Primero intentar con actionEventsUrlAdapter
  if (viewConfig.value.actionEventsUrlAdapter && item.value) {
    return viewConfig.value.actionEventsUrlAdapter(item.value) || null
  }
  // Luego con actionEventsUrl estático
  return viewConfig.value.actionEventsUrl || null
})

/**
 * Estado del Sheet de action events
 */
const actionEventsSheetOpen = ref(false)

/**
 * Acción de historial para mostrar en el header
 */
const historyAction = computed<ShowAction<T> | null>(() => {
  if (!actionEventsUrl.value) return null

  return {
    id: 'action-events-history',
    label: t('nadota.history'),
    icon: History,
    variant: 'outline',
    // Abre un panel: no es una acción que "se complete" (sin toast)
    silent: true,
    handler: () => {
      actionEventsSheetOpen.value = true
    },
  }
})

// Etiqueta de cada campo para el historial de cambios («Nombre» en vez de la columna `name`)
const fieldLabels = computed<Record<string, string>>(() => {
  const labels: Record<string, string> = {}
  const fields = [...computedFields.value, ...computedSections.value.flatMap((section) => section.fields ?? [])]
  for (const field of fields) {
    if (field.key && field.label) labels[field.key] = translateLabel(field.label)
  }
  return labels
})
</script>

<template>
  <div class="flex flex-col h-full gap-0">
    <!-- Loader -->
    <template v-if="isLoading && viewConfig.showLoader !== false">
      <div :class="[cardWidthClass, viewConfig.className]" class="mx-auto w-full">
        <!-- Header skeleton -->
        <div class="px-1 py-2 flex items-center justify-between w-full mx-auto">
          <Skeleton class="h-5 w-40 rounded-md" />
          <div class="flex gap-2">
            <Skeleton class="h-8 w-8 rounded-md" />
            <Skeleton class="h-8 w-8 rounded-md" />
          </div>
        </div>
        <!-- Card skeleton -->
        <Card class="w-full mx-auto rounded-md" :class="cardWidthClass">
          <div class="p-4 sm:p-5">
            <div class="grid grid-cols-12 gap-3 sm:gap-4">
              <div v-for="i in 6" :key="i" class="col-span-12 sm:col-span-6 space-y-1.5 py-1.5">
                <Skeleton class="h-3 w-20 rounded" />
                <Skeleton class="h-4 w-32 rounded" />
              </div>
            </div>
          </div>
        </Card>
      </div>
    </template>

    <!-- Error State - 404 Not Found -->
    <template v-else-if="isError && is404Error">
      <Card class="rounded-md">
        <div class="flex flex-col items-center justify-center p-12">
          <div class="flex items-center justify-center w-16 h-16 rounded-full bg-muted/50 mb-4">
            <span class="text-3xl font-bold text-muted-foreground">404</span>
          </div>
          <h2 class="text-lg font-semibold text-foreground mb-2">{{ $t('nadota.resourceNotFound') }}</h2>
          <p class="text-sm text-muted-foreground text-center max-w-md mb-6">
            {{ $t('nadota.resourceNotFoundDescription') }}
          </p>
          <div class="flex gap-3">
            <button
              class="text-sm text-primary font-medium hover:text-primary/80 transition-colors"
              @click="$router.back()"
            >
              {{ $t('nadota.goBack') }}
            </button>
          </div>
        </div>
      </Card>
    </template>

    <!-- Error State - General -->
    <template v-else-if="isError">
      <Card class="rounded-md">
        <div class="flex items-center justify-center p-8">
          <div class="text-center">
            <p class="text-destructive font-medium mb-2">{{ $t('nadota.errorLoadingDataShow') }}</p>
            <p class="text-sm text-muted-foreground mb-4">{{ errorMessage }}</p>
            <button
              class="text-sm text-primary font-medium hover:text-primary/80 transition-colors"
              @click="() => refetch()"
            >
              {{ $t('nadota.common.retry') }}
            </button>
          </div>
        </div>
      </Card>
    </template>

    <!-- Empty State -->
    <template v-else-if="!item">
      <Card class="rounded-md">
        <div class="flex items-center justify-center p-8">
          <p class="text-muted-foreground">
            {{ viewConfig.emptyMessage || $t('nadota.noDataFoundShow') }}
          </p>
        </div>
      </Card>
    </template>

    <!-- Content -->
    <template v-else>
      <!-- Header (fuera del Card, pero alineado con el mismo ancho) -->
      <ShowHeader
        v-if="viewConfig.showHeader !== false"
        :title="computedTitle"
        :subtitle="computedSubtitle"
        :actions="allActions"
        :item="item"
        :loading-actions="loadingActions"
        :is-fetching="isFetching"
        :back-button="viewConfig.backButton"
        class="w-full mx-auto"
        :class="cardWidthClass"
        @execute="(action) => executeAction(action, item!)"
        @refresh="refetch"
      />

      <!-- Content Card -->
      <Card
        class="relative w-full mx-auto rounded-md"
        :class="[cardWidthClass, viewConfig.className]"
      >
        <!-- Card con Collapsible -->
        <Collapsible v-if="isMainCardCollapsible" v-model:open="isMainCardOpen">
          <CollapsibleTrigger
            class="flex items-center justify-between w-full px-4 py-3 hover:bg-muted/40 transition-colors border-b border-border/40"
          >
            <span class="text-sm font-medium text-foreground/90">{{ mainCardTitle }}</span>
            <ChevronDown
              class="h-4 w-4 text-muted-foreground/60 transition-transform duration-200"
              :class="{ '-rotate-90': !isMainCardOpen }"
            />
          </CollapsibleTrigger>

          <CollapsibleContent>
            <CardContent class="p-4 sm:p-5">
              <!-- Modo con secciones -->
              <template v-if="useSections">
                <div class="divide-y divide-border/40">
                  <ShowSection
                    v-for="section in computedSections"
                    :key="section.id"
                    :section="section"
                    :item="item"
                    :gap-class="gapClass"
                    :parent-id="resourceId"
                    :parent-resource="resourceName"
                    :on-refresh="() => refetch()"
                    :persist-scope="preferenceScope"
                    :field-permissions="fieldPermissions"
                  />
                </div>
              </template>

              <!-- Modo con campos planos -->
              <template v-else-if="computedFields.length > 0">
                <div class="grid grid-cols-12 gap-3 sm:gap-4">
                  <template v-for="field in computedFields" :key="field.id">
                    <ShowField
                      :field="field"
                      :item="item"
                      :parent-id="resourceId"
                      :parent-resource="resourceName"
                      :on-refresh="() => refetch()"
                      :field-permissions="fieldPermissions[field.key]"
                    />
                  </template>
                </div>
              </template>
            </CardContent>
          </CollapsibleContent>
        </Collapsible>

        <!-- Card sin Collapsible (comportamiento original) -->
        <CardContent v-else class="p-4 sm:p-5">
          <!-- Modo con secciones (el aire entre ellas es el py-3 de cada ShowSection) -->
          <template v-if="useSections">
            <div>
              <ShowSection
                v-for="section in computedSections"
                :key="section.id"
                :section="section"
                :item="item"
                :gap-class="gapClass"
                :parent-id="resourceId"
                :parent-resource="resourceName"
                :on-refresh="() => refetch()"
                :persist-scope="preferenceScope"
                :field-permissions="fieldPermissions"
              />
            </div>
          </template>

          <!-- Modo con campos planos -->
          <template v-else-if="computedFields.length > 0">
            <div class="grid grid-cols-12 gap-3 sm:gap-4">
              <template v-for="field in computedFields" :key="field.id">
                <ShowField
                  :field="field"
                  :item="item"
                  :parent-id="resourceId"
                  :parent-resource="resourceName"
                  :on-refresh="() => refetch()"
                  :field-permissions="fieldPermissions[field.key]"
                />
              </template>
            </div>
          </template>
        </CardContent>

        <!-- Indicador de fetching -->
        <div
          v-if="isFetching && !isLoading"
          class="absolute top-3 right-3 bg-card/90 backdrop-blur-sm px-3 py-1.5 rounded-md border border-border/40"
        >
          <span class="text-xs text-muted-foreground font-medium">{{ $t('nadota.updating') }}</span>
        </div>
      </Card>

      <!-- Custom Components con position="below" (fuera del card, similar a relaciones paginadas) -->
      <template v-if="customComponentsBelow.length > 0">
        <component
          v-for="field in customComponentsBelow"
          :key="field.id"
          :is="loadField(field.type)"
          :field="field"
          :item="item"
          class="w-full mx-auto"
          :class="cardWidthClass"
        />
      </template>

      <!-- Relaciones Paginadas -->
      <div
        v-if="paginatedRelations.length > 0"
        class="w-full mx-auto space-y-4"
        :class="cardWidthClass"
      >
        <ShowPaginatedRelation
          v-for="relation in paginatedRelations"
          :key="relation.id"
          :field="relation"
          :parent-id="resourceId"
          :parent-resource="resourceName"
          :persist-scope="preferenceScope"
          :field-permissions="fieldPermissions[relation.key]"
        />
      </div>
    </template>

    <!-- Confirmation Dialog (for CRUD actions) -->
    <ShowActionConfirmDialog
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
    <ShowActionFormDialog
      v-model:open="apiActionDialogOpen"
      v-model:model-value="apiActionFormData"
      :action="activeApiAction"
      :errors="apiActionFormErrors"
      :loading="apiActions?.isExecuting"
      :preparing="apiActionPreparing"
      :resource-id="props.resourceId"
      @confirm="executeApiAction"
      @cancel="closeApiActionDialog"
    />

    <!-- Action Events Sheet -->
    <Sheet v-model:open="actionEventsSheetOpen">
      <SheetContent side="right" class="w-full sm:max-w-xl lg:max-w-2xl overflow-y-auto">
        <SheetHeader class="pb-4 border-b border-border/40">
          <SheetTitle class="flex items-center gap-2">
            <History class="h-5 w-5 text-muted-foreground" />
            {{ $t('nadota.changeHistory') }}
          </SheetTitle>
        </SheetHeader>
        <div class="pt-4 pb-6">
          <ShowActionEvents
            v-if="actionEventsUrl && actionEventsSheetOpen"
            :url="actionEventsUrl"
            :title="''"
            :field-labels="fieldLabels"
          />
        </div>
      </SheetContent>
    </Sheet>
  </div>
</template>
