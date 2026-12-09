import type { Resource } from '../interfaces/Resource'
import type { ResourceField } from '../interfaces/ResourceField'
import type { ShowViewConfig, ShowFieldConfig, ShowSection, ShowAction, BackButtonConfig, PaginatedRelationConfig } from '@/modules/nadota/types/ShowViewConfig'
import type { RouteLocationRaw } from 'vue-router'
import { FieldMode, FieldType } from '@/modules/nadota/types/FieldType'
import { resolveFieldType } from '@/modules/nadota/utils/resolveFieldType'
import type { AnyCreateContext, AttachmentConfig, RelationUrls } from '@/modules/nadota/types/RelationTypes'
import type { FieldValue, MorphConfig, RelationConfig } from '@/modules/nadota/types/FieldConfig'
import { nadotaI18n, nadotaShowFields } from '@/modules/nadota/runtime'

/**
 * Fields del detalle con componente propio que pasa la app (`createNadota({ showFields })`): un field
 * del backend con `->component('<Nombre>')` se pinta con ese `.vue` y su nombre manda sobre el `type`.
 * El resto de la traducción type → FieldType vive en `resolveFieldType`.
 */
function showFieldTypes(): Record<string, FieldType> {
  return Object.fromEntries(Object.keys(nadotaShowFields()).map((name) => [name, FieldType.CUSTOM_COMPONENT]))
}

function getFieldType(field: ResourceField): FieldType {
  return resolveFieldType(field, FieldMode.SHOW, { components: showFieldTypes() })
}

/**
 * Convierte un ResourceField a ShowFieldConfig de nadota
 */
export function resourceFieldToShowField(field: ResourceField): ShowFieldConfig {
  const fieldType = getFieldType(field)

  // Extraer valor
  let value: FieldValue = null
  if (field.value !== undefined && field.value !== null) {
    if (typeof field.value === 'object') {
      // Para belongsTo/morphTo, mantener el objeto completo para acceder a label, resource, etc.
      value = field.value
    } else {
      value = field.value
    }
  }

  // Construir opciones si existen
  const options = field.options || field.props?.options || []

  // Construir configuración de relación
  let relation: (RelationConfig & Partial<MorphConfig>) | undefined = undefined
  if (field.relationType === 'belongsTo' || fieldType === FieldType.BELONGS_TO) {
    relation = {
      resource: field.resource || (field.value as any)?.resource || '',
      keyAttribute: field.relationAttributeKey || 'id',
      labelAttribute: field.relationAttribute || 'name',
    }
  } else if (field.relationType === 'morphTo' || fieldType === FieldType.MORPH_TO) {
    relation = {
      resource: field.resource || (field.value as any)?.resource || '',
      keyAttribute: field.relationAttributeKey || 'id',
      labelAttribute: field.relationAttribute || 'name',
      typeAttribute: field.props?.morphTypeAttribute || 'type',
      idAttribute: field.props?.morphIdAttribute || 'id',
    }
  } else if (field.relationType === 'hasMany' || fieldType === FieldType.HAS_MANY) {
    relation = {
      resource: field.resource || '',
      keyAttribute: 'id',
      labelAttribute: field.relationAttribute || 'name',
    }
  } else if (field.relationType === 'hasOne' || fieldType === FieldType.HAS_ONE) {
    relation = {
      resource: field.resource || field.props?.resource || (field.value as any)?.resource || '',
      keyAttribute: field.relationAttributeKey || 'id',
      labelAttribute: field.relationAttribute || 'label',
    }
  } else if (field.relationType === 'belongsToMany' || fieldType === FieldType.BELONGS_TO_MANY) {
    relation = {
      resource: field.resource || field.props?.resource || '',
      keyAttribute: field.relationAttributeKey || 'id',
      labelAttribute: field.relationAttribute || 'label',
    }
  } else if (field.relationType === 'morphToMany' || fieldType === FieldType.MORPH_TO_MANY) {
    relation = {
      resource: field.resource || field.props?.resource || '',
      keyAttribute: field.relationAttributeKey || 'id',
      labelAttribute: field.relationAttribute || 'label',
    }
  } else if (field.relationType === 'morphedByMany' || fieldType === FieldType.MORPHED_BY_MANY) {
    relation = {
      resource: field.resource || field.props?.resource || '',
      keyAttribute: field.relationAttributeKey || 'id',
      labelAttribute: field.relationAttribute || 'label',
    }
  } else if (field.relationType === 'morphMany' || fieldType === FieldType.MORPH_MANY) {
    relation = {
      resource: field.resource || '',
      keyAttribute: 'id',
      labelAttribute: field.relationAttribute || 'name',
    }
  } else if (field.relationType === 'hasManyThrough' || fieldType === FieldType.HAS_MANY_THROUGH) {
    relation = {
      resource: field.resource || field.props?.resource || '',
      keyAttribute: 'id',
      labelAttribute: field.relationAttribute || 'label',
    }
  }

  // Configuración de archivo/imagen
  let file = undefined
  if (fieldType === FieldType.FILE || fieldType === FieldType.IMAGE) {
    file = {
      showPreview: field.props?.showPreview !== false,
      previewSize: (field.props?.previewSize as 'sm' | 'md' | 'lg') || 'md',
    }
  }

  // Determinar span basado en el tipo de campo
  let span: number | 'full' = 6
  if (fieldType === FieldType.TEXTAREA || fieldType === FieldType.HTML || fieldType === FieldType.CODE || fieldType === FieldType.JSON || fieldType === FieldType.KEY_VALUE || fieldType === FieldType.CUSTOM_COMPONENT) {
    span = 'full'
  } else if (fieldType === FieldType.HAS_MANY || fieldType === FieldType.BELONGS_TO_MANY || fieldType === FieldType.MORPH_TO_MANY || fieldType === FieldType.MORPHED_BY_MANY || fieldType === FieldType.MORPH_MANY || fieldType === FieldType.HAS_MANY_THROUGH) {
    span = 'full'
  }

  // Aplicar span desde props si está definido
  if (field.props?.width) {
    const widthClass = field.props.width as string

    // Manejar 'full' explícito
    if (widthClass.includes('full')) {
      span = 'full'
    } else {
      // Extraer el número del span (maneja tanto "col-span-X" como "cols-span-X" typo)
      const spanMatch = widthClass.match(/cols?-span-(\d+)/)
      if (spanMatch) {
        const spanValue = parseInt(spanMatch[1] ?? '', 10)
        // 12 es full width
        if (spanValue === 12) {
          span = 'full'
        } else if (spanValue >= 1 && spanValue <= 11) {
          span = spanValue
        }
      }
    }
  }

  // Detectar si es una relación paginada
  let paginatedRelation: PaginatedRelationConfig | undefined = undefined
  // Props puede ser un array vacío [] o un objeto, verificar que sea un objeto
  const props = (field.props && typeof field.props === 'object' && !Array.isArray(field.props))
    ? field.props as Record<string, unknown>
    : undefined

  if (props?.paginated === true && props?.paginationUrl) {
    // Construir configuración de relación paginada
    const urls = props.urls as Record<string, string> | undefined

    paginatedRelation = {
      paginated: true,
      limit: (props.limit as number) || 15,
      orderBy: (props.orderBy as string | null) || null,
      orderDirection: (props.orderDirection as 'asc' | 'desc') || 'desc',
      relationType: (props.relationType as string) || field.relationType || 'belongsToMany',
      resource: (props.resource as string) || field.resource || '',
      pivotColumns: (props.pivotColumns as string[]) || [],
      withPivot: (props.withPivot as boolean) || false,
      withTimestamps: (props.withTimestamps as boolean) || false,
      urls: {
        paginationUrl: props.paginationUrl as string,
        options: urls?.options,
        attach: urls?.attach,
        detach: urls?.detach,
        sync: urls?.sync,
      },
      // Contexto para crear items relacionados
      createContext: props.createContext as AnyCreateContext | undefined,
      canCreate: (props.canCreate as boolean) || false,
      attachment: props.attachment as AttachmentConfig | undefined,
    }
  }

  // Agregar createContext, canCreate, attachment, urls a la relación si existen
  if (relation && props) {
    if (props.createContext) {
      relation.createContext = props.createContext as AnyCreateContext
    }
    if (props.canCreate !== undefined) {
      relation.canCreate = props.canCreate as boolean
    }
    if (props.attachment) {
      relation.attachment = props.attachment as AttachmentConfig
    }
    if (props.urls) {
      relation.urls = props.urls as RelationUrls
    }
  }

  // Extraer URLs de attachment (para relaciones no paginadas)
  // Pueden venir en field.props.urls
  const attachmentUrls = props?.urls as Record<string, string> | undefined

  // Generar id único para el campo
  // Para campos de relación sin key, usar el resource name del props
  const fieldId = field.id
    || field.key
    || field.attribute
    || (props?.resource ? `relation_${props.resource}` : null)
    || `field_${field.label?.replace(/\./g, '_') || Date.now()}`

  const showField: ShowFieldConfig = {
    id: fieldId,
    key: field.key || field.attribute || fieldId,
    label: field.label,
    type: fieldType,
    value,
    helpText: field.helpText || field.description || undefined,
    alert: field.alert || undefined,
    // Ruta del componente personalizado (para customComponent)
    component: field.component,
    visibility: {
      index: field.showOnIndex,
      show: field.showOnDetail,
      form: field.showOnCreation || field.showOnUpdate,
      create: field.showOnCreation,
      edit: field.showOnUpdate,
    },
    sortable: field.sortable,
    searchable: field.searchable,
    filterable: field.filterable,
    // Pasar optionsUrl del field (usado para attach dialog)
    optionsUrl: field.optionsUrl ?? undefined,
    options: options.length > 0
      ? options.map(opt => ({
          value: opt.value,
          label: opt.label,
        }))
      : undefined,
    relation,
    file,
    span,
    componentProps: {
      ...field.props,
      // Incluir pivotFields si existe (para belongsToMany)
      ...(field.pivotFields ? { pivotFields: field.pivotFields } : {}),
      // Incluir URLs de attachment si existen (para relaciones no paginadas)
      ...(attachmentUrls ? { urls: attachmentUrls } : {}),
      // Inyectar componentPath para los fields con componente propio de la app (showFields)
      ...(field.component && nadotaShowFields()[field.component]
        ? { isCustomField: true, componentPath: nadotaShowFields()[field.component] }
        : {}),
    },
    paginatedRelation,
    // Dependencias del campo (visibility, disabled, required, options dinámicas)
    dependencies: field.dependencies,
  }

  return showField
}

/**
 * Verifica si un campo es una relación paginada
 */
function isPaginatedRelation(field: ShowFieldConfig): boolean {
  return !!(field.paginatedRelation?.paginated && field.paginatedRelation?.urls?.paginationUrl)
}

/**
 * Agrupa campos por secciones (si tienen una sección definida)
 * Por defecto agrupa campos básicos, relaciones y archivos
 * NOTA: Los campos con paginatedRelation se excluyen de las secciones
 * ya que se renderizan de manera separada en el ShowView
 */
export function groupFieldsIntoSections(fields: ShowFieldConfig[]): ShowSection[] {
  const basicFields: ShowFieldConfig[] = []
  const relationFields: ShowFieldConfig[] = []
  const fileFields: ShowFieldConfig[] = []
  const otherFields: ShowFieldConfig[] = []

  for (const field of fields) {
    if (field.type === FieldType.HIDDEN) continue

    // Excluir campos paginados - se manejan por separado
    if (isPaginatedRelation(field)) continue

    if (field.type === FieldType.BELONGS_TO || field.type === FieldType.BELONGS_TO_MANY || field.type === FieldType.MORPH_TO || field.type === FieldType.MORPH_TO_MANY || field.type === FieldType.MORPHED_BY_MANY || field.type === FieldType.MORPH_MANY || field.type === FieldType.HAS_MANY || field.type === FieldType.HAS_ONE || field.type === FieldType.HAS_MANY_THROUGH) {
      relationFields.push(field)
    } else if (field.type === FieldType.FILE || field.type === FieldType.IMAGE) {
      fileFields.push(field)
    } else if (
      field.type === FieldType.TEXT ||
      field.type === FieldType.NUMBER ||
      field.type === FieldType.EMAIL ||
      field.type === FieldType.URL ||
      field.type === FieldType.DATE ||
      field.type === FieldType.DATETIME ||
      field.type === FieldType.BOOLEAN ||
      field.type === FieldType.SELECT
    ) {
      basicFields.push(field)
    } else {
      otherFields.push(field)
    }
  }

  const sections: ShowSection[] = []

  if (basicFields.length > 0) {
    sections.push({
      id: 'basic',
      title: nadotaI18n().global.t('resources.generalInformation'),
      fields: basicFields,
    })
  }

  if (relationFields.length > 0) {
    sections.push({
      id: 'relations',
      title: nadotaI18n().global.t('resources.relations'),
      fields: relationFields,
      collapsible: true,
    })
  }

  if (fileFields.length > 0) {
    sections.push({
      id: 'files',
      title: nadotaI18n().global.t('resources.files'),
      fields: fileFields,
      collapsible: true,
    })
  }

  if (otherFields.length > 0) {
    sections.push({
      id: 'other',
      title: nadotaI18n().global.t('resources.others'),
      fields: otherFields,
      collapsible: true,
    })
  }

  return sections
}

/**
 * Convierte un Resource completo a ShowViewConfig de nadota
 */
export function resourceToShowConfig<T extends { id: string | number } = Resource>(
  resource: Resource,
  options: {
    useSections?: boolean
    actions?: ShowAction<T>[]
    title?: string | ((item: T) => string)
    subtitle?: string | ((item: T) => string)
    showHeader?: boolean
    gridColumns?: number
    gap?: 'sm' | 'md' | 'lg'
    backButton?: RouteLocationRaw | BackButtonConfig | false
  } = {}
): ShowViewConfig<T> {
  // Filtrar campos que deben mostrarse en detalle
  const visibleFields = resource.attributes.filter(field => {
    return field.showOnDetail !== false
  })

  // Convertir campos
  const fields = visibleFields.map(resourceFieldToShowField)

  // Usar secciones o campos planos
  const useSections = options.useSections ?? false

  const config: ShowViewConfig<T> = {
    title: options.title ?? resource.title,
    subtitle: options.subtitle,
    showHeader: options.showHeader ?? true,
    gap: options.gap ?? 'md',
    actions: options.actions,
    backButton: options.backButton,
  }

  if (useSections) {
    config.sections = groupFieldsIntoSections(fields)
  } else {
    config.fields = fields
  }

  return config
}

/**
 * Hook para usar el adapter de forma reactiva
 */
export function useResourceToShowConfig() {
  return {
    resourceFieldToShowField,
    resourceToShowConfig,
    groupFieldsIntoSections,
  }
}
