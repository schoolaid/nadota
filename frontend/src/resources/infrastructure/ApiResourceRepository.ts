import type { ResourceRepository, ResourceStoreResponse } from '../interfaces/ResourceRepository';
import { nadotaHttp } from '@/modules/nadota/runtime'
import type {
  ResourceFiltersResponse,
  ResourceIndexResponse,
  ResourceInfoResource
} from '../interfaces/responses/ResourceIndexResponse'
import type {
  ApiAction,
  ActionContext,
  ActionsResponse,
  ActionResponse,
  ExecuteActionPayload
} from '@/modules/nadota'

export const ApiResourceRepository: ResourceRepository = {
  index: async (resourceName: string, params: object = {}): Promise<ResourceIndexResponse> => {
    const { data } = await nadotaHttp().get<ResourceIndexResponse>(`/nadota-api/${resourceName}/resource`, params as Record<string, unknown>);
    return data;
  },

  info: async (resourceName: string, params: object = {}): Promise<ResourceInfoResource> => {
    const { data } = await nadotaHttp().get<ResourceInfoResource>(`/nadota-api/${resourceName}/resource/info`, params as Record<string, unknown>);
    return data;
  },

  filters: async (resourceName: string, params: object = {}): Promise<ResourceFiltersResponse> => {
    const { data } = await nadotaHttp().get<ResourceFiltersResponse>(`/nadota-api/${resourceName}/resource/filters`, params as Record<string, unknown>);
    return data;
  },

  show: async (resourceName: string, resourceId: number | string, params: object = {}): Promise<any> => {
    const { data } = await nadotaHttp().get(`/nadota-api/${resourceName}/resource/${resourceId}`, params as Record<string, unknown>);
    return data;
  },

  create: async (resourceName: string, params: object = {}): Promise<any> => {
    const { data } = await nadotaHttp().get(`/nadota-api/${resourceName}/resource/create`, params as Record<string, unknown>);
    return data;
  },

  store: async (resourceName: string, formData: FormData) => {
    const response = await nadotaHttp().post<ResourceStoreResponse>(
      `/nadota-api/${resourceName}/resource`,
      formData
    );
    return response;
  },

  update: async (resourceName: string, resourceId: number | string, formData: FormData) => {
    // Agregar _method para simular PUT con POST (Laravel)
    formData.append('_method', 'PUT')
    const response = await nadotaHttp().post<ResourceStoreResponse>(
      `/nadota-api/${resourceName}/resource/${resourceId}`,
      formData
    );
    return response;
  },

  /**
   * Obtener acciones disponibles para un recurso
   * @param resourceName - Nombre del recurso
   * @param context - Contexto: 'index' o 'detail'
   * @param resourceIds - Registros sobre los que se van a ejecutar (`resources[]`, los mismos ids del
   *   execute): el paquete se los pasa a la acción y sus fields traen el estado del registro como
   *   `default` (D5: «Acceso MCP» abría apagado aunque estuviera encendido). Opcional.
   */
  getActions: async (
    resourceName: string,
    context: ActionContext = 'detail',
    resourceIds: Array<string | number> = []
  ): Promise<ApiAction[]> => {
    const { data } = await nadotaHttp().get<ActionsResponse>(
      `/nadota-api/${resourceName}/resource/actions`,
      resourceIds.length > 0 ? { context, resources: resourceIds } : { context }
    );
    return data.actions;
  },

  /**
   * Ejecutar una acción sobre recursos
   * @param resourceName - Nombre del recurso
   * @param actionKey - Key de la acción a ejecutar
   * @param payload - Datos de la acción (resources + campos del formulario)
   */
  executeAction: async (
    resourceName: string,
    actionKey: string,
    payload: ExecuteActionPayload
  ): Promise<ActionResponse> => {
    const { data } = await nadotaHttp().post<ActionResponse>(
      `/nadota-api/${resourceName}/resource/actions/${actionKey}`,
      payload
    );
    return data;
  }
};