import type { Resource } from '../Resource';

export interface ResourceStoreResponse {
  data: Resource;
  message?: string;
}

export interface ResourceUpdateResponse {
  data: Resource;
  message?: string;
}

export interface ResourceDestroyResponse {
  message?: string;
}

export interface ResourceDestroyForceResponse {
  message?: string;
}

export interface ResourceRestoreResponse {
  data?: Resource;
  message?: string;
}
