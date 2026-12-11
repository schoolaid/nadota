import type { ResourceRepository } from '../interfaces/ResourceRepository';
import type { ResourceFiltersResponse } from '../interfaces/responses/ResourceIndexResponse'
import { ApiResourceRepository } from '../infrastructure/ApiResourceRepository';

import { useQuery } from '@tanstack/vue-query';
import { computed, type ComputedRef, type MaybeRefOrGetter, toValue } from 'vue'
import type { ResourceFilter } from '@/modules/resources/interfaces/ResourceFilter'

export function useGetFiltersResource(
  resourceName: MaybeRefOrGetter<string>,
  params: MaybeRefOrGetter<object> = {},
  repository: ResourceRepository = ApiResourceRepository
) {
  // Query key reactivo que se actualiza cuando cambia resourceName o params
  const queryKey = computed(() => {
    const name = toValue(resourceName)
    const paramsValue = toValue(params)
    const paramsArray = Object.entries(paramsValue).map(([k, v]) => `${k}:${v}`).sort()
    return ['resource-filters', name, ...paramsArray] as const
  })

  const { data, error, isLoading } = useQuery<ResourceFiltersResponse>({
    queryKey,
    queryFn: () => {
      const name = toValue(resourceName)
      const paramsValue = toValue(params)
      return repository.filters(name, paramsValue)
    },
  });

  const filters: ComputedRef<ResourceFilter[]> = computed(() => {
    return data.value ? data.value.data : []
  })

  return {
    filters,
    isLoading,
    error,
  };
}