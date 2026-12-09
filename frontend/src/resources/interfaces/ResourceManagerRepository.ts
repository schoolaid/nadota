import type { ParamsAction } from '@/modules/resources/infrastructure/ApiResourceManagerRepository'
import type {
  ResourceDestroyForceResponse,
  ResourceDestroyResponse,
  ResourceRestoreResponse,
  ResourceStoreResponse,
  ResourceUpdateResponse
} from '@/modules/resources/interfaces/responses/ResourceManagerResponse'

export interface ResourceManagerRepository {
  store: (params: ParamsAction) => Promise<ResourceStoreResponse>;
  update: (params: ParamsAction) => Promise<ResourceUpdateResponse>;
  destroy: (params: ParamsAction) => Promise<ResourceDestroyResponse>;
  destroyForce: (params: ParamsAction) => Promise<ResourceDestroyForceResponse>;
  restore: (params: ParamsAction) => Promise<ResourceRestoreResponse>;
}
