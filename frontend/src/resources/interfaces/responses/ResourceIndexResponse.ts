import type { Resource } from '../Resource';
import type { Links } from '@/modules/resources/interfaces/pagination/Links';
import type { Meta } from '@/modules/resources/interfaces/pagination/Meta';
import type { ResourceFilter } from '@/modules/resources/interfaces/ResourceFilter'
import type { ResourceInfo } from '@/modules/resources/interfaces/ResourceInfo'

export interface ResourceIndexResponse {
  data: Resource[];
  links: Links;
  meta: Meta;
}

export interface ResourceInfoResource {
  data: ResourceInfo
}

export interface ResourceFiltersResponse {
  data: ResourceFilter[];
}

export interface ResourceShowResponse {
  data: Resource;
}
