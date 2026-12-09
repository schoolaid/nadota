import type { AxiosResponse } from 'axios'
import type {
  ResourceIndexResponse,
  ResourceInfoResource,
  ResourceFiltersResponse,
  ResourceShowResponse
} from './responses/ResourceIndexResponse'
import type {
  ApiAction,
  ActionContext,
  ActionResponse,
  ExecuteActionPayload
} from '@/modules/nadota'

export interface ResourceStoreResponse {
  data: {
    id: number | string
  }
  message?: string
}

export interface ResourceRepository {
  index(resourceName: string, params?: object): Promise<ResourceIndexResponse>;
  info(resourceName: string, params?: object): Promise<ResourceInfoResource>;
  create(resourceName: string, params?: object): Promise<ResourceShowResponse>;
  store(resourceName: string, data: FormData): Promise<AxiosResponse<ResourceStoreResponse>>;
  update(resourceName: string, resourceId: number | string, data: FormData): Promise<AxiosResponse<ResourceStoreResponse>>;
  filters(resourceName: string, params?: object): Promise<ResourceFiltersResponse>;
  show(resourceName: string, resourceId: number | string, params?: object): Promise<ResourceShowResponse>;
  getActions(resourceName: string, context?: ActionContext, resourceIds?: Array<string | number>): Promise<ApiAction[]>;
  executeAction(resourceName: string, actionKey: string, payload: ExecuteActionPayload): Promise<ActionResponse>;
}