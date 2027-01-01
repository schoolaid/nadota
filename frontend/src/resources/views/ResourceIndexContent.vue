<script setup lang="ts">
import { ref, computed, toRaw, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import { resolveErrorHandling } from '@/modules/nadota/runtime'
import { useI18n } from 'vue-i18n'
import { IndexView } from '@/modules/nadota'
import type { FiltersObject } from '@/modules/nadota/filters'
import { seedFiltersFromQuery } from '@/modules/resources/utils/seedFiltersFromQuery'
import type { ActionResponse, ExecuteActionPayload } from '@/modules/nadota/types/ActionTypes'
import { Button } from '@/modules/nadota/ui/button'
import { Plus } from 'lucide-vue-next'
import { useResourceIndex } from '@/modules/resources/composables/index-view'
import { useResourceExport } from '@/modules/resources/composables/useResourceExport'
import { ownServerText } from '@/modules/nadota/utils/ownServerText'
import { exportErrorMessage } from '@/modules/resources/utils/exportError'
import { ExportDialog } from '@/modules/nadota/components/export'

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

// Composable unificado - una sola request para config (resource, fields, filters, actions)
const {
  repository,
  indexConfig,
  filtersConfig,
  resource,
  apiActions,
  exportConfig,
  canExport,
  pollingInterval,
  isLoading: configLoading,
  resourceName,
} = useResourceIndex()

// ============================================
// Export
// ============================================

const exportDialogOpen = ref(false)

const { exportData, isExporting, exportError, availableFormats, availableColumns, defaultColumns } =
  useResourceExport(resourceName, {
    exportConfig,
    onExportStart: () => {},
    onExportSuccess: (filename) => {
      toast.success(t('resources.exportSuccess'), {
        description: filename,
      })
      exportDialogOpen.value = false
    },
    onExportError: (error) => {
      const handling = resolveErrorHandling(error, 'query')
      if (handling.handled) return
      toast.error(t('resources.exportError'), {
        // El message de un 4xx (el cuerpo ya viene leído del Blob); si no, el texto del error
        description: exportErrorMessage(error),
        ...handling.toast,
      })
    },
  })

/**
 * Manejar solicitud de exportación
 */
async function handleExport(data: { format: 'csv' | 'excel' | 'pdf'; columns: string[] }) {
  try {
    await exportData({
      format: data.format,
      columns: data.columns,
      filters: appliedFilters.value,
    })
  } catch (error) {
    // `exportData` relanza después de avisar (`onExportError`): ese ya se atendió; cualquier otro sigue
    if (toRaw(exportError.value) !== error) throw error
  }
}

// Filtros aplicados
const appliedFilters = ref<FiltersObject>({})

// --- Deep-linking de filtros desde la URL ---
// Permite enlazar a una lista ya filtrada (ej. la card de suscripciones de un plan →
// /resources/subscription?plan_id=3). Se siembra una sola vez por recurso, cuando carga su
// filtersConfig, y SOLO con keys que el recurso declara como filtro (incluye keyFrom/keyTo de
// rangos). Así, params ajenos (page, sort) o filtros inexistentes no se inyectan; si el recurso
// no declara ese filtro, degrada elegante (lista completa).
const seededResource = ref<string | null>(null)

// Resetear filtros (y habilitar re-seed) cuando cambia el recurso
watch(resourceName, () => {
  appliedFilters.value = {}
  seededResource.value = null
})

// Sembrar desde la URL cuando el filtersConfig del recurso esté disponible
watch(
  filtersConfig,
  (config) => {
    const name = resourceName.value
    if (!name || seededResource.value === name) return
    // La primera config llega SIN campos (antes de que responda `resource/filters`): esa vuelta
    // no cuenta, hay que esperar a los campos o el filtro de la URL se pierde.
    const seeded = seedFiltersFromQuery(config, route.query)
    if (seeded === null) return
    seededResource.value = name
    if (Object.keys(seeded).length > 0) appliedFilters.value = seeded
  },
  { immediate: true },
)

// Parámetros para IndexView (incluyendo filtros)
const indexParams = computed(() => {
  const filters = appliedFilters.value

  const cleanFilters: Record<string, unknown> = {}

  Object.entries(filters).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') {
      return
    }

    if (Array.isArray(value) && value.length === 0) {
      return
    }

    if (
      typeof value === 'object' &&
      !Array.isArray(value) &&
      Object.keys(value as object).length === 0
    ) {
      return
    }

    if (typeof value === 'object' && value !== null && 'calendar' in value) {
      const dateValue = value as { toString?: () => string }
      if (dateValue.toString) {
        cleanFilters[key] = dateValue.toString()
      }
      return
    }

    if (key.endsWith('_from') || key.endsWith('_to')) {
      const baseKey = key.replace(/_from$|_to$/, '')
      if (!cleanFilters[baseKey]) {
        cleanFilters[baseKey] = {}
      }
      const suffix = key.endsWith('_from') ? 'start' : 'end'
      if (typeof value === 'object' && value !== null && 'calendar' in value) {
        ;(cleanFilters[baseKey] as Record<string, unknown>)[suffix] = (
          value as { toString?: () => string }
        ).toString?.()
      } else {
        ;(cleanFilters[baseKey] as Record<string, unknown>)[suffix] = value
      }
      return
    }

    cleanFilters[key] = value
  })

  const params: Record<string, unknown> = {}

  if (Object.keys(cleanFilters).length > 0) {
    Object.entries(cleanFilters).forEach(([key, value]) => {
      if (typeof value === 'object' && !Array.isArray(value) && value !== null) {
        Object.entries(value as Record<string, unknown>).forEach(([subKey, subValue]) => {
          params[`filters[${key}][${subKey}]`] = subValue
        })
      } else if (Array.isArray(value)) {
        params[`filters[${key}]`] = value
      } else {
        params[`filters[${key}]`] = value
      }
    })
  }

  return params
})

// ============================================
// API Actions
// ============================================

const isExecutingAction = ref(false)

async function executeAction(
  actionKey: string,
  payload: ExecuteActionPayload,
): Promise<ActionResponse> {
  isExecutingAction.value = true
  try {
    const response = await repository.value.executeAction(actionKey, payload)
    handleActionResponse(response)
    return response
  } finally {
    isExecutingAction.value = false
  }
}

function handleActionResponse(response: ActionResponse) {
  switch (response.type) {
    case 'message':
      toast.success((ownServerText(response.message) ?? translateMessage(response.message)) || t('resources.actionCompleted'))
      break

    case 'danger':
      toast.error((ownServerText(response.message) ?? translateMessage(response.message)) || t('nadota.actionError'))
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

const apiActionsConfig = computed(() => ({
  enabled: apiActions.value.length > 0,
  actions: apiActions.value,
  isLoading: false,
  isExecuting: isExecutingAction.value,
  executeAction,
}))
</script>

<template>
  <div class="flex flex-col h-[calc(100vh-var(--chrome-h))]">
    <!-- Descripción del recurso (el «Crear» vive en la barra de búsqueda/filtros) -->
    <p v-if="resource?.description" class="text-sm text-muted-foreground max-w-2xl mb-3">
      {{ $t(resource.description) }}
    </p>

    <!-- IndexView de Nadota -->
    <div class="flex flex-col flex-1 overflow-hidden">
      <IndexView
        v-if="repository && !configLoading"
        :key="resourceName"
        :repository="repository"
        :config="indexConfig"
        :params="indexParams"
        :filters-config="filtersConfig"
        :filters="appliedFilters"
        :api-actions="apiActionsConfig"
        :can-export="canExport"
        :is-exporting="isExporting"
        :polling-interval="pollingInterval"
        @update:filters="appliedFilters = $event"
        @export="exportDialogOpen = true"
      >
        <template v-if="resource?.canCreate" #header-actions>
          <Button as-child size="sm" class="h-8 gap-2 text-xs font-medium shadow-none">
            <RouterLink :to="{ name: 'resources.create' }">
              <Plus class="h-3.5 w-3.5" />
              <span>{{ $t('nadota.common.create') }}</span>
            </RouterLink>
          </Button>
        </template>
      </IndexView>
    </div>
  </div>

  <!-- Export Dialog -->
  <ExportDialog
    v-if="canExport && exportConfig"
    v-model:open="exportDialogOpen"
    :columns="availableColumns"
    :formats="availableFormats"
    :default-columns="defaultColumns"
    :loading="isExporting"
    :title="$t('nadota.exportData')"
    :description="$t('resources.selectExportOptions')"
    @export="handleExport"
  />
</template>
