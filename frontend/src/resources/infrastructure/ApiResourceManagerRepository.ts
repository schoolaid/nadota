import { nadotaHttp } from '@/modules/nadota/runtime'
import type { ResourceManagerRepository } from '@/modules/resources/interfaces/ResourceManagerRepository'
import type {
  ResourceDestroyForceResponse,
  ResourceDestroyResponse,
  ResourceRestoreResponse,
  ResourceStoreResponse,
  ResourceUpdateResponse
} from '@/modules/resources/interfaces/responses/ResourceManagerResponse'

export interface ParamsAction {
  resourceName: string
  resourceId: number | string
  params: FormData
}

export const ApiResourceManagerRepository: ResourceManagerRepository = {
  store: async (params: ParamsAction): Promise<ResourceStoreResponse> => {
    const { data } = await nadotaHttp().post<ResourceStoreResponse>(
      `/nadota-api/${params.resourceName}/resource`,
      params.params
    )

    return data
  },

  update: async (params: ParamsAction): Promise<ResourceUpdateResponse> => {
    const { data } = await nadotaHttp().post<ResourceUpdateResponse>(
      `/nadota-api/${params.resourceName}/resource/${params.resourceId}`,
      params.params
    )
    return data
  },

  destroy: async (params: ParamsAction): Promise<ResourceDestroyResponse> => {
    const { data } = await nadotaHttp().delete<ResourceDestroyResponse>(
      `/nadota-api/${params.resourceName}/resource/${params.resourceId}`,
      {}
    )

    return data
  },

  destroyForce: async (params: ParamsAction): Promise<ResourceDestroyForceResponse> => {
    const { data } = await nadotaHttp().delete<ResourceDestroyForceResponse>(
      `/nadota-api/${params.resourceName}/resource/${params.resourceId}/force`,
      {}
    )
    return data
  },
  restore: async (params: ParamsAction): Promise<ResourceRestoreResponse> => {
    const { data } = await nadotaHttp().post<ResourceRestoreResponse>(
      `/nadota-api/${params.resourceName}/resource/${params.resourceId}/restore`,
      {}
    )
    return data
  }
}
