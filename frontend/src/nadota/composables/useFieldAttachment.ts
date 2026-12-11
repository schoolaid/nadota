/**
 * Composable para operaciones de Attachment en campos de relación (no paginados)
 *
 * Diseñado para usarse en componentes de show como FieldBelongsToMany, FieldHasMany
 * donde los items vienen inline en el field value (no paginados).
 *
 * @example
 * ```ts
 * const {
 *   canAttach,
 *   canDetachItem,
 *   attach,
 *   detach,
 *   isAttaching,
 *   isDetaching,
 *   attachmentUrls,
 * } = useFieldAttachment({
 *   field: props.field,
 *   onSuccess: () => emit('refresh'),
 * })
 * ```
 */

import { computed, type ComputedRef } from 'vue'
import { useAttachment } from './useAttachment'
import type { FieldConfig } from '../types/FieldConfig'
import type { AttachmentUrls, PivotDataInput } from '../types/AttachmentTypes'

// ============================================================================
// Tipos
// ============================================================================

/**
 * Item de una relación belongsToMany/hasMany
 */
export interface RelationItem {
  id: number | string
  label?: string
  permissions?: {
    attach?: boolean
    detach?: boolean
  }
}

/**
 * Opciones para el composable
 */
export interface UseFieldAttachmentOptions {
  /**
   * Configuración del campo
   */
  field: FieldConfig

  /**
   * Callback al completar attach exitosamente
   */
  onAttachSuccess?: () => void

  /**
   * Callback al completar detach exitosamente
   */
  onDetachSuccess?: () => void

  /**
   * Si mostrar toasts
   * @default true
   */
  showToasts?: boolean
}

/**
 * Resultado del composable
 */
export interface UseFieldAttachmentResult {
  // URLs
  attachmentUrls: ComputedRef<AttachmentUrls>

  // Capacidades generales
  canAttach: ComputedRef<boolean>
  canDetach: ComputedRef<boolean>

  // Verificar permiso de detach por item
  canDetachItem: (item: RelationItem) => boolean

  // Operaciones
  attach: (items: (number | string)[], pivot?: PivotDataInput) => Promise<void>
  detach: (items: (number | string)[]) => Promise<void>
  detachItem: (item: RelationItem) => Promise<void>

  // Estados
  isAttaching: ComputedRef<boolean>
  isDetaching: ComputedRef<boolean>
  isProcessing: ComputedRef<boolean>
}

// ============================================================================
// Composable
// ============================================================================

export function useFieldAttachment(options: UseFieldAttachmentOptions): UseFieldAttachmentResult {
  const { field, onAttachSuccess, onDetachSuccess, showToasts = true } = options

  // Extraer URLs del field config
  // Pueden venir en múltiples ubicaciones dependiendo de la estructura:
  // 1. field.componentProps.urls (BelongsToMany)
  // 2. field.componentProps.attachment.urls (HasMany)
  // 3. field.componentProps.props.urls (anidado)
  // 4. field.paginatedRelation?.urls (para relaciones paginadas)
  // 5. Directamente en field.componentProps (attach, detach, etc.)
  const componentProps = field.componentProps as Record<string, unknown> | undefined

  // HasMany: Config de attachment con flag enabled
  const attachmentConfig = computed(() => {
    return componentProps?.attachment as { enabled?: boolean; urls?: Partial<AttachmentUrls> } | undefined
  })

  // Flag para saber si attachment está habilitado (HasMany)
  const isAttachmentEnabled = computed(() => {
    // Si existe attachmentConfig, usar su flag enabled
    if (attachmentConfig.value) {
      return attachmentConfig.value.enabled !== false
    }
    // Para otros tipos (BelongsToMany), siempre habilitado si hay URLs
    return true
  })

  const attachmentUrls = computed<AttachmentUrls>(() => {
    const urls = componentProps?.urls as Partial<AttachmentUrls> | undefined
    const attachmentConfigUrls = attachmentConfig.value?.urls
    const nestedProps = componentProps?.props as { urls?: Partial<AttachmentUrls> } | undefined
    const paginatedUrls = (field as any).paginatedRelation?.urls as Partial<AttachmentUrls> | undefined
    // optionsUrl viene a nivel del field (no en componentProps)
    const fieldOptionsUrl = (field as any).optionsUrl as string | undefined

    return {
      options: urls?.options || attachmentConfigUrls?.options || nestedProps?.urls?.options || paginatedUrls?.options || fieldOptionsUrl,
      attachable: urls?.attachable || attachmentConfigUrls?.attachable || nestedProps?.urls?.attachable || paginatedUrls?.attachable || (componentProps?.attachable as string),
      attach: urls?.attach || attachmentConfigUrls?.attach || nestedProps?.urls?.attach || paginatedUrls?.attach || (componentProps?.attach as string),
      detach: urls?.detach || attachmentConfigUrls?.detach || nestedProps?.urls?.detach || paginatedUrls?.detach || (componentProps?.detach as string),
      sync: urls?.sync || attachmentConfigUrls?.sync || nestedProps?.urls?.sync || paginatedUrls?.sync || (componentProps?.sync as string),
      paginationUrl: urls?.paginationUrl || attachmentConfigUrls?.paginationUrl || nestedProps?.urls?.paginationUrl || paginatedUrls?.paginationUrl,
    }
  })

  // Usar el composable de attachment con URLs reactivas
  const {
    attach: attachItems,
    detach: detachItems,
    isAttaching,
    isDetaching,
    isProcessing,
    canAttach: canAttachBase,
    canDetach: canDetachBase,
  } = useAttachment({
    urls: attachmentUrls,
    fieldKey: field.key,
    showToasts,
    onAttachSuccess: onAttachSuccess ? () => onAttachSuccess() : undefined,
    onDetachSuccess: onDetachSuccess ? () => onDetachSuccess() : undefined,
  })

  // Combinar capacidades base con flag de enabled
  const canAttach = computed(() => isAttachmentEnabled.value && canAttachBase.value)
  const canDetach = computed(() => isAttachmentEnabled.value && canDetachBase.value)

  /**
   * Verifica si un item específico puede ser desvinculado
   */
  function canDetachItem(item: RelationItem): boolean {
    return item.permissions?.detach === true && canDetach.value
  }

  /**
   * Attach items (batch)
   */
  async function attach(items: (number | string)[], pivot?: PivotDataInput): Promise<void> {
    await attachItems(items, pivot)
  }

  /**
   * Detach items (batch)
   */
  async function detach(items: (number | string)[]): Promise<void> {
    await detachItems(items)
  }

  /**
   * Detach un solo item
   */
  async function detachItem(item: RelationItem): Promise<void> {
    await detachItems([item.id])
  }

  return {
    attachmentUrls,
    canAttach,
    canDetach,
    canDetachItem,
    attach,
    detach,
    detachItem,
    isAttaching,
    isDetaching,
    isProcessing,
  }
}

export default useFieldAttachment
