import { computed, type Ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import type { AnyCreateContext, CreateContextPolymorphic } from '../types/RelationTypes'
import { buildCreateQueryParams, parseCreateQueryParams, isPolymorphicContext } from '../types/RelationTypes'

/**
 * Resultado del parseo de query params
 */
export interface ParsedCreateContext {
  prefill: Record<string, unknown>
  lock: string[]
  returnUrl: string | null
  parentResource: string | null
  parentId: string | null
}

/**
 * Composable para manejar createContext en formularios de creación
 *
 * Provee funcionalidad para:
 * - Navegar al formulario de creación con valores prefill y campos bloqueados
 * - Parsear los query params en el formulario de creación
 * - Aplicar prefill y lock a los campos del formulario
 */
export function useCreateContext() {
  const router = useRouter()
  const route = useRoute()

  /**
   * Parsea los query params actuales para obtener el contexto de creación
   */
  const parsedContext = computed<ParsedCreateContext>(() => {
    return parseCreateQueryParams(route.query as Record<string, string | string[] | undefined>)
  })

  /**
   * Navega al formulario de creación con el contexto proporcionado
   * @param context - CreateContext con la información de navegación
   * @param resource - Key del recurso (usado para construir la ruta si createUrl no está disponible)
   */
  function navigateToCreate(context: AnyCreateContext, resource?: string): void {
    const queryParams = buildCreateQueryParams(context)

    // Usar createUrl si está disponible, sino construir la ruta
    const targetResource = resource || context.relatedResource

    router.push({
      name: `${targetResource}-create`,
      query: queryParams,
    })
  }

  /**
   * Navega a una URL específica con el contexto como query params
   * @param url - URL destino
   * @param context - CreateContext con la información
   */
  function navigateToCreateUrl(url: string, context: AnyCreateContext): void {
    const queryParams = buildCreateQueryParams(context)
    const urlWithParams = new URL(url, window.location.origin)

    Object.entries(queryParams).forEach(([key, value]) => {
      urlWithParams.searchParams.set(key, value)
    })

    router.push(urlWithParams.pathname + urlWithParams.search)
  }

  /**
   * Verifica si un campo debe estar bloqueado (no editable)
   * @param fieldKey - Key del campo
   */
  function isFieldLocked(fieldKey: string): boolean {
    return parsedContext.value.lock.includes(fieldKey)
  }

  /**
   * Obtiene el valor prefill para un campo
   * @param fieldKey - Key del campo
   */
  function getPrefillValue(fieldKey: string): unknown {
    return parsedContext.value.prefill[fieldKey]
  }

  /**
   * Verifica si hay un contexto de creación activo (viniendo de una relación)
   */
  const hasCreateContext = computed(() => {
    return parsedContext.value.parentResource !== null ||
      Object.keys(parsedContext.value.prefill).length > 0
  })

  /**
   * Obtiene la URL de retorno si existe
   */
  const returnUrl = computed(() => parsedContext.value.returnUrl)

  /**
   * Navega a la URL de retorno después de crear exitosamente
   */
  function navigateBack(): void {
    if (parsedContext.value.returnUrl) {
      router.push(parsedContext.value.returnUrl)
    } else {
      router.back()
    }
  }

  /**
   * Aplica el prefill a los valores del formulario
   * @param formValues - Valores actuales del formulario (reactivo)
   * @returns Valores con prefill aplicado
   */
  function applyPrefillToForm(formValues: Record<string, unknown>): Record<string, unknown> {
    const prefill = parsedContext.value.prefill

    if (Object.keys(prefill).length === 0) {
      return formValues
    }

    return {
      ...formValues,
      ...prefill,
    }
  }

  /**
   * Genera la configuración de campos con lock aplicado
   * @param fields - Array de campos del formulario
   * @returns Campos con disabled aplicado según lock
   */
  function applyLockToFields<T extends { key: string; disabled?: boolean }>(fields: T[]): T[] {
    const lockedKeys = parsedContext.value.lock

    if (lockedKeys.length === 0) {
      return fields
    }

    return fields.map(field => {
      if (lockedKeys.includes(field.key)) {
        return {
          ...field,
          disabled: true,
        }
      }
      return field
    })
  }

  return {
    // Estado
    parsedContext,
    hasCreateContext,
    returnUrl,

    // Navegación
    navigateToCreate,
    navigateToCreateUrl,
    navigateBack,

    // Helpers para campos
    isFieldLocked,
    getPrefillValue,
    applyPrefillToForm,
    applyLockToFields,

    // Re-exports útiles
    isPolymorphicContext,
    buildCreateQueryParams,
    parseCreateQueryParams,
  }
}

/**
 * Composable simplificado para uso en componentes de relación (HasMany, HasOne, etc.)
 * Proporciona solo la funcionalidad de navegación
 */
export function useRelationCreateContext() {
  const router = useRouter()

  /**
   * Navega al formulario de creación con el contexto
   */
  function navigateToCreate(context: AnyCreateContext): void {
    const queryParams = buildCreateQueryParams(context)

    router.push({
      name: `${context.relatedResource}-create`,
      query: queryParams,
    })
  }

  /**
   * Abre la URL de creación directamente (para cuando createUrl ya es una ruta completa)
   */
  function openCreateUrl(context: AnyCreateContext): void {
    const queryParams = buildCreateQueryParams(context)

    // Si createUrl es una ruta relativa, usarla directamente
    if (context.createUrl.startsWith('/')) {
      const url = new URL(context.createUrl, window.location.origin)
      Object.entries(queryParams).forEach(([key, value]) => {
        url.searchParams.set(key, value)
      })
      router.push(url.pathname + url.search)
    } else {
      // Si es un nombre de ruta, navegar con query params
      router.push({
        path: context.createUrl,
        query: queryParams,
      })
    }
  }

  /**
   * Construye la URL completa de creación con query params
   */
  function buildCreateUrl(context: AnyCreateContext): string {
    const queryParams = buildCreateQueryParams(context)
    const searchParams = new URLSearchParams(queryParams)
    return `${context.createUrl}?${searchParams.toString()}`
  }

  return {
    navigateToCreate,
    openCreateUrl,
    buildCreateUrl,
    buildCreateQueryParams,
    isPolymorphicContext,
  }
}
