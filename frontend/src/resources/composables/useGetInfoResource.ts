import type { ResourceRepository } from '../interfaces/ResourceRepository';
import type { ResourceInfoResource } from '../interfaces/responses/ResourceIndexResponse';
import { ApiResourceRepository } from '../infrastructure/ApiResourceRepository';

import { useQuery } from '@tanstack/vue-query';
import { computed, type ComputedRef, type MaybeRefOrGetter, toValue } from 'vue'
import type { ResourceInfo } from '@/modules/resources/interfaces/ResourceInfo'

export function useGetInfoResource(
  resourceName: MaybeRefOrGetter<string>,
  params: MaybeRefOrGetter<object> = {},
  repository: ResourceRepository = ApiResourceRepository
) {
  // Query key reactivo que se actualiza cuando cambia resourceName o params
  const queryKey = computed(() => {
    const name = toValue(resourceName)
    const paramsValue = toValue(params)
    const paramsArray = Object.entries(paramsValue).map(([k, v]) => `${k}:${v}`).sort()
    return ['resource-info', name, ...paramsArray] as const
  })

  const { data, error, isLoading: loading, isFetching } = useQuery<ResourceInfoResource>({
    queryKey,
    queryFn: () => {
      const name = toValue(resourceName)
      const paramsValue = toValue(params)
      return repository.info(name, paramsValue)
    },
  });

  const info: ComputedRef<ResourceInfo> = computed(() => {
    return data.value ? data.value.data : {
      key: 'default',
      title: 'Default',
      perPage: 15,
      allowedPerPage: [5, 10, 15, 25, 50, 100],
      allowedSoftDeletes: false,
      canCreate: false,
      components: {}
    }
  })

  return {
    info,
    loading,
    isFetching,
    error,
  };
}