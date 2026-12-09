import { markRaw, type Component } from 'vue'
import * as LucideIcons from 'lucide-vue-next'
import type { ResourceSection } from '../interfaces/ResourceConfig'
import type { ShowSection, ShowFieldConfig } from '@/modules/nadota/types/ShowViewConfig'
import type { ResourceField } from '../interfaces/ResourceField'
import { resourceFieldToShowField } from './resourceToShowConfig'

/**
 * Obtener un componente de icono de lucide por nombre
 * @param iconName - Nombre del icono (ej: "Link", "Clock", "Globe")
 * @returns Componente de lucide o undefined
 */
export function getIconComponent(iconName: string | undefined): Component | undefined {
  if (!iconName) return undefined

  // LucideIcons exporta todos los iconos
  const icons = LucideIcons as Record<string, unknown>
  const icon = icons[iconName]

  if (icon && typeof icon === 'object') {
    return markRaw(icon as Component)
  }

  return undefined
}

/**
 * Convierte las secciones de la API (ResourceSection) a secciones de ShowView (ShowSection)
 *
 * @param sections - Secciones de la API con fieldKeys
 * @param fields - Campos del resource con valores (ResourceField[]) - vienen del item.attributes
 * @param translateFn - Función de traducción opcional para títulos y descripciones
 * @returns Secciones compatibles con ShowView
 *
 * @example
 * ```ts
 * const showSections = adaptResourceSectionsToShowSections(
 *   detailSections.value,
 *   item.attributes,
 *   t
 * )
 * ```
 */
export function adaptResourceSectionsToShowSections(
  sections: ResourceSection[],
  fields: ResourceField[],
  translateFn?: (key: string) => string
): ShowSection[] {
  // Crear un mapa de fields por key para búsqueda rápida
  const fieldsByKey = new Map<string, ResourceField>()
  fields.forEach(field => {
    // Usar field.key, field.attribute, o generar una clave alternativa para relaciones
    // Algunos campos de relación (como hasOne) pueden tener key y attribute vacíos
    const props = (field.props && typeof field.props === 'object' && !Array.isArray(field.props))
      ? field.props as Record<string, unknown>
      : undefined
    const key = field.key
      || field.attribute
      || (props?.resource ? `relation_${props.resource}` : null)
      || field.label
    if (key) {
      fieldsByKey.set(key, field)
    }
  })

  // Función helper para traducir si está disponible
  const t = (key: string) => translateFn ? translateFn(key) : key

  // Rastrear campos usados en secciones para detectar huérfanos
  const usedFieldKeys = new Set<string>()

  const resultSections = sections.map((section, index) => {
    // Obtener los fields que pertenecen a esta sección
    const sectionFields: ShowFieldConfig[] = section.fieldKeys
      .map(key => {
        const field = fieldsByKey.get(key)
        if (field) usedFieldKeys.add(key)
        return field
      })
      .filter((field): field is ResourceField => field !== undefined)
      .filter(field => field.showOnDetail !== false)
      // Excluir relaciones paginadas - se renderizan fuera del card
      .filter(field => !isPaginatedRelationField(field))
      .map(field => resourceFieldToShowField(field))

    // Si es tipo "default", no tiene título/icono/colapso
    if (section.type === 'default') {
      return {
        id: `section-${index}`,
        fields: sectionFields,
        collapsible: false,
        defaultCollapsed: false
      }
    }

    // Sección con título, icono y posibilidad de colapso
    return {
      id: `section-${index}-${section.title || 'untitled'}`,
      title: section.title ? t(section.title) : undefined,
      description: section.description ? t(section.description) : undefined,
      icon: getIconComponent(section.icon),
      fields: sectionFields,
      collapsible: section.collapsible ?? true,
      defaultCollapsed: section.collapsed ?? false
    }
  }).filter(section => section.fields.length > 0)

  // Encontrar campos huérfanos (showOnDetail=true pero no incluidos en ninguna sección)
  const orphanFields: ShowFieldConfig[] = []
  fieldsByKey.forEach((field, key) => {
    if (
      !usedFieldKeys.has(key) &&
      field.showOnDetail !== false &&
      !isPaginatedRelationField(field)
    ) {
      orphanFields.push(resourceFieldToShowField(field))
    }
  })

  // Si hay campos huérfanos, agregarlos a las secciones existentes o crear nuevas
  if (orphanFields.length > 0) {
    // hasOne y belongsTo se tratan como campos normales (van en el card principal)
    const simpleRelationTypes = ['hasOne', 'belongsTo', 'morphTo']
    // hasMany y otras relaciones múltiples van en sección separada
    const multiRelationTypes = ['hasMany', 'belongsToMany', 'morphToMany', 'morphedByMany', 'morphMany', 'hasManyThrough']

    const simpleFields = orphanFields.filter(f => !multiRelationTypes.includes(f.type))
    const multiRelationFields = orphanFields.filter(f => multiRelationTypes.includes(f.type))

    // Agregar campos simples (incluyendo hasOne) a la primera sección existente o crear una nueva
    if (simpleFields.length > 0) {
      if (resultSections.length > 0) {
        // Agregar al final de la primera sección
        resultSections[0].fields.push(...simpleFields)
      } else {
        // Crear sección default si no hay ninguna
        resultSections.push({
          id: 'section-default',
          fields: simpleFields,
          collapsible: false,
          defaultCollapsed: false
        })
      }
    }

    // Relaciones múltiples van en sección separada
    if (multiRelationFields.length > 0) {
      resultSections.push({
        id: 'section-relations-orphan',
        title: t('resources.relations'),
        fields: multiRelationFields,
        collapsible: true,
        defaultCollapsed: false
      })
    }
  }

  return resultSections
}

/**
 * Verifica si un campo debería renderizarse como relación paginada
 * y no incluirse en las secciones normales
 */
export function isPaginatedRelationField(field: ResourceField): boolean {
  if ((field.type === 'hasMany' || field.type === 'belongsToMany') && field.props) {
    const props = typeof field.props === 'object' && !Array.isArray(field.props) ? field.props : null
    return props?.paginated === true && !!props?.paginationUrl
  }
  return false
}

/**
 * Filtra campos que son relaciones paginadas de una lista de secciones
 * Estos campos se renderizan por separado fuera del card principal
 */
export function filterPaginatedRelationsFromSections(sections: ShowSection[]): ShowSection[] {
  return sections.map(section => ({
    ...section,
    fields: section.fields.filter(field => {
      // No filtrar aquí ya que resourceFieldToShowField ya maneja la conversión
      // y las relaciones paginadas se detectan por paginatedRelation.paginated
      return !(field.paginatedRelation?.paginated && field.paginatedRelation?.urls?.paginationUrl)
    })
  })).filter(section => section.fields.length > 0)
}
