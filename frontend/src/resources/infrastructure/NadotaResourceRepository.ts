import type {
  BaseRepository,
  ApiIndexResponse,
  ApiResponse,
  ApiMessageResponse,
  QueryParams,
  PaginationMeta,
  ApiAction,
  ActionContext,
  ActionResponse,
  ExecuteActionPayload
} from '@/modules/nadota'
import type { AxiosResponse } from 'axios'
import { ApiResourceRepository } from './ApiResourceRepository'
import { ApiResourceManagerRepository } from './ApiResourceManagerRepository'
import { nadotaHttp, nadotaI18n } from '@/modules/nadota/runtime'
import type { Resource } from '../interfaces/Resource'
import type { ResourcePermissionsResponse, ResourcePermissionsData } from '../interfaces/responses/ResourcePermissionsResponse'

/**
 * Tipo del recurso creado
 */
interface CreatedResource {
  id: number | string
}

/**
 * Adapter: Convierte ApiResourceRepository (legacy) a BaseRepository (Nadota)
 *
 * Este adapter permite usar el sistema legacy de resources con Nadota
 * sin necesidad de reescribir toda la API
 */
/**
 * Tipo extendido del repository con métodos de actions
 */
export interface NadotaResourceRepositoryType extends Required<Pick<BaseRepository<Resource, FormData, FormData>, 'index' | 'show' | 'queryKey' | 'modelKey' | 'store' | 'update' | 'delete' | 'restore' | 'forceDelete'>> {
  /**
   * Obtener acciones disponibles para el recurso
   */
  getActions: (context?: ActionContext, resourceIds?: Array<string | number>) => Promise<ApiAction[]>

  /**
   * Ejecutar una acción sobre recursos
   */
  executeAction: (actionKey: string, payload: ExecuteActionPayload) => Promise<ActionResponse>

  /**
   * Obtener permisos y URLs de un recurso específico
   */
  getPermissions: (id: number | string) => Promise<ResourcePermissionsData>
}

/**
 * Adapter: Convierte ApiResourceRepository (legacy) a BaseRepository (Nadota)
 *
 * Este adapter permite usar el sistema legacy de resources con Nadota
 * sin necesidad de reescribir toda la API
 */
export const NadotaResourceRepository = (
  resourceName: string
): NadotaResourceRepositoryType => {
  return {
    /**
     * Query key para cache de TanStack Query
     */
    queryKey: () => ['resources', resourceName] as const,

    /**
     * Model key para paginación
     */
    modelKey: () => resourceName,

    /**
     * Index: Obtener lista de recursos
     */
    index: async (params?: QueryParams): Promise<AxiosResponse<ApiIndexResponse<Resource>>> => {
      // Llamar al repository legacy
      const response = await ApiResourceRepository.index(resourceName, params || {})

      // Adaptar el meta del formato legacy al formato de Nadota
      // La API puede enviar valores como arrays [valor, valor], necesitamos extraer el primer valor
      const legacyMeta = response.meta as any
      
      // Helper para extraer valor de array o usar el valor directo
      const extractValue = (value: any): any => {
        if (Array.isArray(value)) {
          return value[0] ?? value[value.length - 1] ?? null
        }
        return value
      }
      
      // Extraer valores, manejando arrays
      const currentPage = extractValue(legacyMeta.current_page) ?? 1
      const from = extractValue(legacyMeta.from) ?? 0
      const to = extractValue(legacyMeta.to) ?? 0
      const total = extractValue(legacyMeta.total) ?? 0
      const lastPage = extractValue(legacyMeta.last_page) ?? (total > 0 ? Math.ceil(total / (extractValue(legacyMeta.per_page) ?? 15)) : 1)
      const perPageRaw = extractValue(legacyMeta.per_page)
      const perPage = typeof perPageRaw === 'string' ? Number(perPageRaw) : (perPageRaw ?? 15)
      const path = extractValue(legacyMeta.path) ?? ''
      
      // Adaptar links si vienen en el meta
      const links = Array.isArray(legacyMeta.links) 
        ? legacyMeta.links.map((link: any) => ({
            url: extractValue(link.url),
            label: extractValue(link.label) ?? '',
            active: extractValue(link.active) ?? false,
            page: extractValue(link.page) ?? null
          }))
        : []
      
      const adaptedMeta: PaginationMeta = {
        current_page: currentPage,
        from: from,
        last_page: lastPage,
        links: links,
        path: path,
        per_page: perPage,
        to: to,
        total: total
      }

      // Adaptar la respuesta al formato de Nadota
      const adaptedResponse: AxiosResponse<ApiIndexResponse<Resource>> = {
        data: {
          data: response.data as Resource[],
          meta: adaptedMeta,
          links: response.links || {
            first: null,
            last: null,
            prev: null,
            next: null
          }
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config: {} as never
      }

      return adaptedResponse
    },

    /**
     * Show: Obtener un recurso por ID
     */
    show: async (id: number | string, params?: QueryParams): Promise<AxiosResponse<ApiResponse<Resource>>> => {
      // Llamar al repository legacy
      const response = await ApiResourceRepository.show(resourceName, id, params || {})

      // Adaptar la respuesta al formato de Nadota
      const adaptedResponse: AxiosResponse<ApiResponse<Resource>> = {
        data: {
          data: response.data as Resource,
          message: undefined
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config: {} as never
      }

      return adaptedResponse
    },

    /**
     * Store: Crear un nuevo recurso
     */
    store: async (data: FormData): Promise<AxiosResponse<ApiResponse<Resource>>> => {
      // Llamar al repository legacy
      const response = await ApiResourceRepository.store(resourceName, data)

      // Adaptar la respuesta al formato de Nadota
      const adaptedResponse: AxiosResponse<ApiResponse<Resource>> = {
        data: {
          // store/update devuelven el registro plano (HTTP-013), no la forma de show
          data: response.data.data as unknown as Resource,
          message: response.data.message
        },
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
        config: response.config
      }

      return adaptedResponse
    },

    /**
     * Update: Actualizar un recurso existente
     */
    update: async (id: number | string, data: FormData): Promise<AxiosResponse<ApiResponse<Resource>>> => {
      // Llamar al repository legacy
      const response = await ApiResourceRepository.update(resourceName, id, data)

      // Adaptar la respuesta al formato de Nadota
      const adaptedResponse: AxiosResponse<ApiResponse<Resource>> = {
        data: {
          // store/update devuelven el registro plano (HTTP-013), no la forma de show
          data: response.data.data as unknown as Resource,
          message: response.data.message
        },
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
        config: response.config
      }

      return adaptedResponse
    },

    /**
     * Delete: Eliminar un recurso (soft delete)
     */
    delete: async (id: number | string): Promise<AxiosResponse<ApiMessageResponse>> => {
      // Llamar al repository legacy
      const response = await ApiResourceManagerRepository.destroy({
        resourceName,
        resourceId: id,
        params: null as unknown as FormData
      })

      // Adaptar la respuesta al formato de Nadota
      const adaptedResponse: AxiosResponse<ApiMessageResponse> = {
        data: {
          message: response?.message || nadotaI18n().global.t('resources.recordDeleted')
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config: {} as never
      }

      return adaptedResponse
    },

    /**
     * Restore: Restaurar un recurso eliminado
     */
    restore: async (id: number | string): Promise<AxiosResponse<ApiResponse<Resource>>> => {
      // Llamar al repository legacy
      const response = await ApiResourceManagerRepository.restore({
        resourceName,
        resourceId: id,
        params: null as unknown as FormData
      })

      // Adaptar la respuesta al formato de Nadota
      const adaptedResponse: AxiosResponse<ApiResponse<Resource>> = {
        data: {
          data: response?.data as Resource,
          message: response?.message || nadotaI18n().global.t('resources.recordRestored')
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config: {} as never
      }

      return adaptedResponse
    },

    /**
     * ForceDelete: Eliminar permanentemente un recurso
     */
    forceDelete: async (id: number | string): Promise<AxiosResponse<ApiMessageResponse>> => {
      // Llamar al repository legacy
      const response = await ApiResourceManagerRepository.destroyForce({
        resourceName,
        resourceId: id,
        params: null as unknown as FormData
      })

      // Adaptar la respuesta al formato de Nadota
      const adaptedResponse: AxiosResponse<ApiMessageResponse> = {
        data: {
          message: response?.message || nadotaI18n().global.t('resources.recordPermanentlyDeleted')
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config: {} as never
      }

      return adaptedResponse
    },

    /**
     * GetActions: Obtener acciones disponibles para el recurso
     */
    getActions: async (
      context: ActionContext = 'detail',
      resourceIds?: Array<string | number>
    ): Promise<ApiAction[]> => {
      return ApiResourceRepository.getActions(resourceName, context, resourceIds)
    },

    /**
     * ExecuteAction: Ejecutar una acción sobre recursos
     */
    executeAction: async (actionKey: string, payload: ExecuteActionPayload): Promise<ActionResponse> => {
      return ApiResourceRepository.executeAction(resourceName, actionKey, payload)
    },

    /**
     * GetPermissions: Obtener permisos y URLs de un recurso específico
     */
    getPermissions: async (id: number | string): Promise<ResourcePermissionsData> => {
      const { data } = await nadotaHttp().get<ResourcePermissionsResponse>(
        `/nadota-api/${resourceName}/resource/${id}/permissions`,
        {}
      )
      return data.data
    }
  }
}
