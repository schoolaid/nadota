import { ref, computed, type MaybeRefOrGetter, toValue } from 'vue'
import { useRoute } from 'vue-router'
import { nadotaHttp, nadotaT } from '@/modules/nadota/runtime'
import { readBlobErrorBody } from '../utils/exportError'
import type { ResourceExportConfig, ExportFormat, ExportFormatType, ExportColumn } from '../interfaces/ResourceConfig'

/**
 * Parámetros para la exportación
 */
export interface ExportParams {
  /**
   * Formato de exportación
   */
  format: ExportFormatType

  /**
   * Columnas a exportar (keys)
   */
  columns?: string[]

  /**
   * Nombre del archivo (sin extensión)
   */
  filename?: string

  /**
   * Búsqueda aplicada
   */
  search?: string

  /**
   * Campo para ordenar
   */
  sortBy?: string

  /**
   * Dirección del ordenamiento
   */
  sortDirection?: 'asc' | 'desc'

  /**
   * Filtros aplicados
   */
  filters?: Record<string, unknown>
}

/**
 * Opciones del composable
 */
export interface UseResourceExportOptions {
  /**
   * Configuración de exportación del recurso
   */
  exportConfig: MaybeRefOrGetter<ResourceExportConfig | null>

  /**
   * Callback cuando la exportación inicia
   */
  onExportStart?: () => void

  /**
   * Callback cuando la exportación termina con éxito
   */
  onExportSuccess?: (filename: string) => void

  /**
   * Callback cuando la exportación falla
   */
  onExportError?: (error: Error) => void
}

/**
 * Composable para manejar la exportación de recursos
 *
 * @param resourceName - Nombre del recurso
 * @param options - Opciones de configuración
 * @returns Estado y métodos para exportación
 *
 * @example
 * ```ts
 * const { exportData, isExporting, canExport } = useResourceExport(
 *   'users',
 *   { exportConfig }
 * )
 *
 * // Exportar
 * await exportData({
 *   format: 'csv',
 *   columns: ['name', 'email']
 * })
 * ```
 */
export function useResourceExport(
  resourceName?: MaybeRefOrGetter<string>,
  options: UseResourceExportOptions = { exportConfig: null }
) {
  const route = useRoute()

  // Resource name: usar el parámetro o el de la ruta
  const computedResourceName = computed(() => {
    if (resourceName) {
      return toValue(resourceName)
    }
    return (route.params.resourceName as string) || ''
  })

  // Estado
  const isExporting = ref(false)
  const exportError = ref<Error | null>(null)

  // Configuración reactiva
  const config = computed(() => toValue(options.exportConfig))

  /**
   * Si la exportación está habilitada
   */
  const canExport = computed(() => {
    return config.value?.enabled === true
  })

  /**
   * Formatos disponibles
   */
  const availableFormats = computed<ExportFormat[]>(() => {
    return config.value?.formats ?? []
  })

  /**
   * Obtiene la extensión del archivo según el formato
   */
  function getFileExtension(format: ExportFormatType): string {
    const formatConfig = availableFormats.value.find(f => f.format === format)
    return formatConfig?.extension ?? format
  }

  /**
   * Columnas disponibles para exportar
   */
  const availableColumns = computed<ExportColumn[]>(() => {
    return config.value?.columns ?? []
  })

  /**
   * Columnas seleccionadas por defecto
   */
  const defaultColumns = computed<string[]>(() => {
    return config.value?.defaultColumns ?? []
  })

  /**
   * Límite de registros para exportación síncrona
   */
  const syncLimit = computed(() => {
    return config.value?.syncLimit ?? 1000
  })

  /**
   * Ejecuta la exportación
   *
   * @param params - Parámetros de exportación
   */
  async function exportData(params: ExportParams): Promise<void> {
    if (!canExport.value) {
      throw new Error(nadotaT('nadota.exportNotEnabled'))
    }

    const name = computedResourceName.value
    if (!name) {
      throw new Error(nadotaT('nadota.exportResourceNameRequired'))
    }

    isExporting.value = true
    exportError.value = null
    options.onExportStart?.()

    try {
      // Construir query params
      const queryParams: Record<string, unknown> = {
        format: params.format
      }

      if (params.columns && params.columns.length > 0) {
        queryParams['columns[]'] = params.columns
      }

      if (params.filename) {
        queryParams.filename = params.filename
      }

      if (params.search) {
        queryParams.search = params.search
      }

      if (params.sortBy) {
        queryParams.sortBy = params.sortBy
      }

      if (params.sortDirection) {
        queryParams.sortDirection = params.sortDirection
      }

      if (params.filters) {
        Object.entries(params.filters).forEach(([key, value]) => {
          if (value !== undefined && value !== null && value !== '') {
            queryParams[`filters[${key}]`] = value
          }
        })
      }

      const response = await nadotaHttp().getBlob(
        `/nadota-api/${name}/resource/export`,
        queryParams
      )

      // Obtener el nombre del archivo desde el header Content-Disposition
      const contentDisposition = response.headers?.['content-disposition'] || ''
      let filename = `${name}_export.${getFileExtension(params.format)}`

      const filenameMatch = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/)
      if (filenameMatch && filenameMatch[1]) {
        filename = filenameMatch[1].replace(/['"]/g, '')
      }

      // Crear blob y descargar
      const blob = new Blob([response.data], {
        type: response.headers?.['content-type'] || 'application/octet-stream'
      })

      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)

      options.onExportSuccess?.(filename)
    } catch (error) {
      const err = error instanceof Error ? error : new Error(nadotaT('nadota.exportFailed'))
      // El cuerpo del error llega como Blob (responseType: 'blob'): se lee para que traiga su message
      await readBlobErrorBody(err)
      exportError.value = err
      options.onExportError?.(err)
      throw err
    } finally {
      isExporting.value = false
    }
  }

  /**
   * Obtiene el MIME type según el formato
   */
  function getMimeType(format: ExportFormatType): string {
    const mimeTypes: Record<ExportFormatType, string> = {
      csv: 'text/csv',
      excel: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      pdf: 'application/pdf'
    }
    return mimeTypes[format] || 'application/octet-stream'
  }

  return {
    // State
    isExporting,
    exportError,

    // Computed
    canExport,
    availableFormats,
    availableColumns,
    defaultColumns,
    syncLimit,

    // Methods
    exportData,
    getFileExtension,
    getMimeType
  }
}
