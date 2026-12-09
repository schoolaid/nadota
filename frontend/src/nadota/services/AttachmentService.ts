/**
 * Servicio para operaciones de Attachment en relaciones
 *
 * Maneja:
 * - GET attachable: Obtener items disponibles para adjuntar
 * - POST attach: Adjuntar items a la relación
 * - POST detach: Separar items de la relación
 * - POST sync: Sincronizar items (reemplazar todos)
 *
 * Las URLs vienen pre-construidas desde el backend en el field config.
 */

import { nadotaHttp, nadotaI18n } from '@/modules/nadota/runtime'
import type {
  AttachableParams,
  AttachableResponse,
  OptionsResponse,
  AttachRequest,
  AttachResponse,
  DetachRequest,
  DetachResponse,
  SyncRequest,
  SyncResponse,
  AttachmentError,
  AttachmentErrorType,
} from '../types/AttachmentTypes'

/**
 * Servicio de Attachment
 *
 * @example
 * ```ts
 * // Obtener items disponibles
 * const available = await AttachmentService.getAttachable(
 *   '/nadota-api/users/resource/1/attachable/roles',
 *   { search: 'admin', per_page: 10 }
 * )
 *
 * // Adjuntar items
 * const result = await AttachmentService.attach(
 *   '/nadota-api/users/resource/1/attach/roles',
 *   { items: [3, 7], pivot: { is_admin: false } }
 * )
 *
 * // Separar items
 * await AttachmentService.detach(
 *   '/nadota-api/users/resource/1/detach/roles',
 *   { items: [3] }
 * )
 * ```
 */
export const AttachmentService = {
  /**
   * Obtiene items disponibles para adjuntar
   *
   * Soporta dos formatos de respuesta:
   * - attachable: { data: [...], meta }
   * - options: { success, options: [...], meta }
   *
   * @param url URL del endpoint attachable u options (viene del field config)
   * @param params Parámetros de búsqueda y paginación
   */
  async getAttachable(
    url: string,
    params?: AttachableParams
  ): Promise<AttachableResponse> {
    const response = await nadotaHttp().get<AttachableResponse | OptionsResponse>(
      url,
      {
        search: params?.search || '',
        per_page: params?.per_page || 25,
        page: params?.page || 1,
      }
    )

    const data = response.data

    // Normalizar respuesta de options a formato attachable
    if ('options' in data && Array.isArray(data.options)) {
      const optionsData = data as OptionsResponse
      return {
        data: optionsData.options.map(opt => ({
          id: opt.value,
          label: opt.label,
        })),
        meta: {
          current_page: params?.page || 1,
          per_page: params?.per_page || 25,
          total: optionsData.meta?.total || optionsData.options.length,
          last_page: Math.ceil((optionsData.meta?.total || optionsData.options.length) / (params?.per_page || 25)),
        },
      }
    }

    return data as AttachableResponse
  },

  /**
   * Adjunta items a la relación (batch)
   *
   * POST /{resource}/resource/{id}/attach/{field}
   *
   * @param url URL del endpoint attach (viene del field config)
   * @param request Items a adjuntar y datos pivot opcionales
   */
  async attach(
    url: string,
    request: AttachRequest
  ): Promise<AttachResponse> {
    const response = await nadotaHttp().post<AttachResponse>(
      url,
      {
        items: request.items,
        ...(request.pivot && { pivot: request.pivot }),
      }
    )

    return response.data
  },

  /**
   * Separa items de la relación (batch)
   *
   * POST /{resource}/resource/{id}/detach/{field}
   *
   * @param url URL del endpoint detach (viene del field config)
   * @param request Items a separar
   */
  async detach(
    url: string,
    request: DetachRequest
  ): Promise<DetachResponse> {
    const response = await nadotaHttp().post<DetachResponse>(
      url,
      {
        items: request.items,
      }
    )

    return response.data
  },

  /**
   * Sincroniza items (reemplaza todos)
   *
   * POST /{resource}/resource/{id}/sync/{field}
   *
   * Solo soportado en: BelongsToMany, MorphToMany, MorphedByMany
   *
   * @param url URL del endpoint sync (viene del field config)
   * @param request Items a sincronizar, pivot data y opción de detaching
   */
  async sync(
    url: string,
    request: SyncRequest
  ): Promise<SyncResponse> {
    const response = await nadotaHttp().post<SyncResponse>(
      url,
      {
        items: request.items,
        ...(request.pivot && { pivot: request.pivot }),
        detaching: request.detaching ?? true,
      }
    )

    return response.data
  },

  /**
   * Parsea un error de la API a un AttachmentError tipado
   */
  parseError(error: unknown): AttachmentError {
    // Error de Axios
    if (error && typeof error === 'object' && 'response' in error) {
      const axiosError = error as { response?: { status?: number; data?: { message?: string; current?: number; limit?: number; attempting?: number } } }
      const status = axiosError.response?.status
      const data = axiosError.response?.data

      let type: AttachmentErrorType = 'UNKNOWN'
      // Un 5xx nunca se muestra como texto (puede traer la excepción); el resto, el motivo del API
      const message =
        (status ?? 0) >= 500
          ? nadotaI18n().global.t('nadota.serverError')
          : data?.message || nadotaI18n().global.t('nadota.unknownError')

      switch (status) {
        case 403:
          type = 'UNAUTHORIZED'
          break
        case 404:
          type = 'FIELD_NOT_FOUND'
          break
        case 422:
          // Determinar tipo por mensaje
          if (message.includes('not attachable')) {
            type = 'NOT_ATTACHABLE'
          } else if (message.includes('not supported')) {
            type = message.includes('Sync') ? 'SYNC_NOT_SUPPORTED' : 'UNSUPPORTED_RELATION'
          } else if (message.includes('limit')) {
            type = 'LIMIT_EXCEEDED'
          } else if (message.includes('No items')) {
            type = 'NO_ITEMS'
          }
          break
      }

      return {
        type,
        message,
        details: data?.current !== undefined
          ? {
              current: data.current,
              limit: data.limit,
              attempting: data.attempting,
            }
          : undefined,
      }
    }

    // Error genérico
    if (error instanceof Error) {
      return {
        type: 'UNKNOWN',
        message: error.message,
      }
    }

    return {
      type: 'UNKNOWN',
      message: nadotaI18n().global.t('nadota.unknownError'),
    }
  },
}

export default AttachmentService
