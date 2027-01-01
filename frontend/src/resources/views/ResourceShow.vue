<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { NadotaResourceRepository } from '@/modules/resources/infrastructure/NadotaResourceRepository'
import { resourceFieldToShowField } from '@/modules/resources/adapters/resourceToShowConfig'
import { adaptResourceSectionsToShowSections } from '@/modules/resources/adapters/resourceSectionAdapter'
import { useGetResourceConfig } from '@/modules/resources/composables/useGetResourceConfig'
import { ShowView } from '@/modules/nadota'
import { nadotaRestoreConfirmText, nadotaUsePageTitle, notifyNadotaSaved } from '@/modules/nadota/runtime'
import { ownServerText } from '@/modules/nadota/utils/ownServerText'
import { recordTitleOrNull } from '@/modules/resources/utils/resourceTitles'
import { recordFallbackTitle } from '@/modules/resources/utils/recordFallbackTitle'
import type { Resource } from '@/modules/resources/interfaces/Resource'
import type { ShowViewConfig } from '@/modules/nadota/types/ShowViewConfig'
import type { ApiAction, ActionResponse, ExecuteActionPayload } from '@/modules/nadota/types/ActionTypes'

const props = defineProps<{
  resourceName?: string
  resourceId?: string | number | string[]
  /** La ficha propia que nos monta pinta algo debajo (deja plegar el card de detalles). */
  hasContentBelow?: boolean
}>()

const route = useRoute()
const router = useRouter()
const { t } = useI18n()

/**
 * Helper para traducir mensajes que pueden contener múltiples keys separadas por espacios
 */
function translateMessage(value: string | undefined | null): string {
  if (!value) return ''
  const parts = value.split(' ')
  return parts.map(part => t(part)).join(' ')
}

// Resource name y ID reactivos
const resourceName = computed(() => props.resourceName || (route.params.resourceName as string))
const resourceId = computed(() => {
  const id = props.resourceId || route.params.resourceId
  // Normalizar: si es array, tomar el primer elemento
  return Array.isArray(id) ? id[0] : id
})

// Título del registro en el breadcrumb (y en la pestaña). Si nadota manda el título del *recurso*
// («Horarios»), se queda el `#id` de la ruta; `recordTitleOrNull` lo re-evalúa cuando llega la config.
// Si tampoco hay título propio, el primer campo de texto del registro (`recordFallbackTitle`).
const recordTitle = ref<string | null>(null)
const fallbackTitle = ref<string | null>(null)
// El título del registro en el breadcrumb lo pone la app (`createNadota({ usePageTitle })`).
nadotaUsePageTitle()(
  () => recordTitleOrNull(resourceName.value, recordTitle.value) ?? fallbackTitle.value,
)

function handleTitleResolved(title: string) {
  recordTitle.value = title
}

function handleLoaded(item: Resource) {
  fallbackTitle.value = recordFallbackTitle(item)
}

// Repository para ShowView (incluye show, delete, restore, forceDelete, actions)
const repository = computed(() => NadotaResourceRepository(resourceName.value))

// Obtener configuración del recurso (incluyendo sections, detailCardWidth y mainCardCollapsible)
const {
  detailSections,
  detailCardWidth,
  mainCardCollapsible,
  mainCardDefaultCollapsed,
  mainCardTitle
} = useGetResourceConfig(resourceName)

// ============================================
// API Actions
// ============================================

const apiActions = ref<ApiAction[]>([])
const isLoadingActions = ref(false)
const isExecutingAction = ref(false)

/**
 * Cargar acciones desde la API
 */
async function fetchActions() {
  isLoadingActions.value = true
  try {
    // Con el registro: los fields de la acción traen su estado como default (D5)
    const id = resourceId.value
    apiActions.value = await repository.value.getActions('detail', id !== undefined ? [id] : [])
  } catch (error) {
    console.error('[ResourceShow] Error fetching actions:', error)
    apiActions.value = []
  } finally {
    isLoadingActions.value = false
  }
}

/**
 * Volver a pedir las acciones al abrir el dialog de una, y devolver esa. Un fallo lo avisa `ShowView`.
 */
async function refreshAction(actionKey: string): Promise<ApiAction | null> {
  const id = resourceId.value
  const actions = await repository.value.getActions('detail', id !== undefined ? [id] : [])
  return actions.find((action) => action.key === actionKey) ?? null
}

/**
 * Ejecutar una acción
 */
async function executeAction(actionKey: string, payload: ExecuteActionPayload): Promise<ActionResponse> {
  isExecutingAction.value = true
  try {
    const response = await repository.value.executeAction(actionKey, payload)
    handleActionResponse(response)
    // La acción pudo cambiar el registro: la próxima vez el dialog abre con el estado nuevo
    if (response.type !== 'danger') void fetchActions()
    return response
  } finally {
    isExecutingAction.value = false
  }
}

/**
 * Manejar la respuesta de una acción
 */
function handleActionResponse(response: ActionResponse) {
  switch (response.type) {
    case 'message':
      toast.success((ownServerText(response.message) ?? translateMessage(response.message)) || t('resources.actionCompletedSuccessfully'))
      break

    case 'danger':
      toast.error((ownServerText(response.message) ?? translateMessage(response.message)) || t('resources.errorExecutingAction'))
      break

    case 'redirect':
      if (response.url) {
        if (response.url.startsWith('/')) {
          void router.push(response.url)
        } else {
          window.location.href = response.url
        }
      }
      break

    case 'download':
      if (response.url) {
        const link = document.createElement('a')
        link.href = response.url
        link.download = response.filename || 'download'
        link.target = '_blank'
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
      }
      break

    case 'openInNewTab':
      if (response.url) {
        window.open(response.url, '_blank')
      }
      break
  }
}

// Cargar actions cuando cambia el recurso o el registro (los defaults son del registro)
watch(
  [resourceName, resourceId],
  () => {
    void fetchActions()
  },
  { immediate: true }
)

// `ResourceShowWrapper` monta este componente con `key` por registro, salvo en su rama de error (sin
// componente propio), que lo reutiliza: ahí el título del registro anterior no debe quedarse.
watch([resourceName, resourceId], () => {
  recordTitle.value = null
  fallbackTitle.value = null
})

/**
 * Configuración de API Actions para ShowView
 */
const apiActionsConfig = computed(() => ({
  enabled: true,
  actions: apiActions.value,
  isLoading: isLoadingActions.value,
  isExecuting: isExecutingAction.value,
  executeAction,
  refreshAction
}))

/**
 * Verificar si hay secciones definidas en la API
 */
const hasSections = computed(() => detailSections.value.length > 0)

/**
 * Configuración para ShowView
 * ShowView obtiene los datos internamente usando el repository
 */
const showConfig = computed((): ShowViewConfig<Resource> => ({
  showHeader: true,
  gap: 'md',
  backButton: {
    to: { name: 'resources', params: { resourceName: resourceName.value } },
    text: t('resources.back'),
    show: true,
  },
  // Extraer título del Resource
  titleAdapter: (item: Resource) => item.title || '',
  // Extraer secciones dinámicamente si están definidas en la API
  sectionsAdapter: hasSections.value
    ? (item: Resource) => {
        if (!item.attributes) return []
        return adaptResourceSectionsToShowSections(
          detailSections.value,
          item.attributes,
          t
        )
      }
    : undefined,
  // Extraer campos del Resource.attributes (solo si no hay secciones)
  fieldsAdapter: hasSections.value
    ? undefined
    : (item: Resource) => {
        if (!item.attributes) return []
        return item.attributes
          .filter(attr => {
            if (attr.showOnDetail === false) return false
            // Excluir solo hasMany/belongsToMany PAGINADOS (se renderizan por separado)
            if ((attr.type === 'hasMany' || attr.type === 'belongsToMany') && attr.props) {
              const props = typeof attr.props === 'object' && !Array.isArray(attr.props) ? attr.props : null
              if (props?.paginated === true && props?.paginationUrl) {
                return false
              }
            }
            return true
          })
          .map(resourceFieldToShowField)
      },
  // Extraer relaciones paginadas del Resource.attributes
  paginatedRelationsAdapter: (item: Resource) => {
    if (!item.attributes) return []
    return item.attributes
      .filter(attr => {
        if (attr.showOnDetail === false) return false
        if ((attr.type === 'hasMany' || attr.type === 'belongsToMany') && attr.props) {
          const props = typeof attr.props === 'object' && !Array.isArray(attr.props) ? attr.props : null
          return props?.paginated === true && props?.paginationUrl
        }
        return false
      })
      .map(resourceFieldToShowField)
  },
  // CRUD actions generadas automáticamente usando el repository
  crudActions: {
    edit: {
      enabled: true,
      route: (item: Resource) => ({
        name: 'resources.edit',
        params: { resourceName: resourceName.value, resourceId: String(item.id) }
      }),
    },
    delete: {
      enabled: true,
      confirmTitle: t('resources.deleteThisRecord'),
      confirmDescription: t('resources.thisActionCanBeUndone'),
    },
    restore: {
      enabled: true,
      confirmTitle: t('resources.restoreThisRecord'),
      // Un recurso cuyo restaurar no deja todo como estaba pone su texto (createNadota restoreConfirmText)
      confirmDescription: nadotaRestoreConfirmText(resourceName.value) ?? t('resources.recordWillBeActiveAgain'),
    },
    forceDelete: {
      enabled: true,
      confirmTitle: t('resources.deletePermanentlyQuestion'),
      confirmDescription: t('resources.thisActionCannotBeUndone'),
    },
    callbacks: {
      onRestoreSuccess: (_item: Resource, restored: Resource | null) => {
        notifyNadotaSaved(restored, { resourceName: resourceName.value, operation: 'restore' })
      },
      onForceDeleteSuccess: async () => {
        router.push({ name: 'resources', params: { resourceName: resourceName.value } })
      },
    },
  },
  // Helpers para permisos y estado
  getPermissions: (item: Resource) => item.permissions,
  isDeleted: (item: Resource) => !!item.deletedAt,
  // Extraer URL de action events del Resource
  actionEventsUrlAdapter: (item: Resource) => item.actionEventsUrl || null,
  // Ancho del card de detalle (desde config del recurso)
  detailCardWidth: detailCardWidth.value as ShowViewConfig<Resource>['detailCardWidth'],
  // Configuración del card principal colapsable (desde config del recurso)
  mainCardCollapsible: mainCardCollapsible.value,
  hasContentBelow: props.hasContentBelow,
  mainCardDefaultCollapsed: mainCardDefaultCollapsed.value,
  mainCardTitle: mainCardTitle.value ?? undefined,
}))
</script>

<template>
  <ShowView
    :key="`show-${resourceName}-${String(resourceId)}`"
    :repository="repository"
    :resource-id="resourceId ?? ''"
    :config="showConfig"
    :api-actions="apiActionsConfig"
    @title-resolved="handleTitleResolved"
    @loaded="handleLoaded"
  />
</template>
