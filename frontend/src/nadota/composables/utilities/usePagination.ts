import type { PaginationMeta } from '../../interfaces/ApiResponses'
import { computed, ref, watch, type ComputedRef } from 'vue'
import { useUserPreferences } from '@/modules/nadota/composables/utilities/useUserPreferences'

export interface PaginationOptions {
  page?: number
  perPage?: number
  /** Scope para persistir preferencias (ej: 'resources:users') */
  persistScope?: string
}

const paginations = ref(new Map<string, PaginationOptions>())
const metas = ref(new Map<string, PaginationMeta>())

const defaultMeta: PaginationMeta = {
  current_page: 1,
  from: 1,
  last_page: 1,
  links: [],
  path: '',
  per_page: 10,
  to: 1,
  total: 1,
}

export const usePagination = (
  key: ComputedRef<string | undefined>,
  options: PaginationOptions = {
    page: 1,
    perPage: 10,
  },
) => {
  // Si hay scope, intentar cargar perPage guardado
  const preferences = options.persistScope ? useUserPreferences(options.persistScope) : null
  const savedPerPage = preferences?.perPage.value

  // Usar perPage guardado si existe
  const effectivePerPage = savedPerPage || options?.perPage || 10

  const validateKey = () => {
    const keyValue = key.value
    if (keyValue && !paginations.value.has(keyValue)) {
      paginations.value.set(keyValue, {
        page: options?.page || 1,
        perPage: effectivePerPage,
      })

      metas.value.set(keyValue, defaultMeta)
    }
  }

  watch(
    key,
    () => {
      validateKey()
    },
    { immediate: true },
  )

  const setPage = (page: number) => {
    const keyValue = key.value
    if (!keyValue) return

    const pagination = paginations.value.get(keyValue)
    if (pagination) {
      pagination.page = page
    }
  }

  const setPerPage = (perPage: number) => {
    const keyValue = key.value
    if (!keyValue) return

    const pagination = paginations.value.get(keyValue)
    if (pagination) {
      pagination.perPage = perPage
    }

    // Persistir preferencia
    if (preferences) {
      preferences.setPerPage(perPage)
    }
  }

  const setMeta = (meta: PaginationMeta) => {
    const keyValue = key.value
    if (!keyValue) return

    metas.value.set(keyValue, meta)
    // NO llamar setPage aquí - la página ya fue establecida por el usuario
    // Solo actualizamos el meta con la información de la respuesta
  }

  const getPagination = computed(() => {
    const keyValue = key.value
    if (!keyValue) {
      return {
        page: options.page ?? 1,
        perPage: options.perPage ?? 10,
      }
    }

    const pagination = paginations.value.get(keyValue)
    return {
      page: pagination?.page ?? options.page ?? 1,
      perPage: pagination?.perPage ?? options.perPage ?? 10,
    }
  })

  const getMeta = computed(() => {
    const keyValue = key.value
    if (!keyValue) return defaultMeta

    return metas.value.get(keyValue) ?? defaultMeta
  })

  return {
    setPage,
    setPerPage,
    setMeta,
    getMeta,
    getPagination,
  }
}
