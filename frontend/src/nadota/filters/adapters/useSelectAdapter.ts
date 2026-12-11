import { computed, type ComputedRef, type MaybeRefOrGetter, toValue } from 'vue'
import type {
  SelectAsyncFilterFieldConfig,
  SelectAsyncMultipleFilterFieldConfig,
  SelectMeilisearchFilterFieldConfig
} from '../types'

/**
 * Tipo para los composables de selects que retornan optionsUrl
 */
type SelectComposableWithUrl = {
  optionsUrl: ComputedRef<string>
  [key: string]: any
}

/**
 * Tipo para los composables de selects que retornan configuración de Meilisearch
 */
type MeilisearchSelectComposable = {
  indexName: string
  labelField: string
  valueField: string
  placeholder?: string
  searchPlaceholder?: string
  useSchoolFilter?: boolean
  [key: string]: any
}

/**
 * Helper para crear campos de filtro con composables de selects
 *
 * Este helper facilita la integración de los composables de selects
 * con DynamicFilters, manteniendo la reactividad.
 *
 * @example
 * ```ts
 * import { useGradesSelect, useStudentsSelect } from '@/modules/shared/composables/selects'
 * import { createSelectAsyncField } from '@/modules/nadota/filters'
 *
 * const gradeId = ref<number>()
 * const { optionsUrl: gradesUrl } = useGradesSelect()
 * const { optionsUrl: studentsUrl } = useStudentsSelect(gradeId)
 *
 * const fields = [
 *   createSelectAsyncField({
 *     key: 'gradeId',
 *     label: 'Grado',
 *     location: 'quick',
 *     optionsUrl: gradesUrl  // ComputedRef<string>
 *   }),
 *   createSelectAsyncField({
 *     key: 'studentId',
 *     label: 'Estudiante',
 *     location: 'quick',
 *     optionsUrl: studentsUrl,  // ComputedRef<string> - se actualiza cuando gradeId cambia
 *     dependsOn: 'gradeId',
 *     filterParam: 'grade_id'
 *   })
 * ]
 * ```
 */
export function createSelectAsyncField(
  config: Omit<SelectAsyncFilterFieldConfig, 'type' | 'optionsUrl'> & {
    /**
     * URL del endpoint o ComputedRef<string> desde un composable
     * Si es ComputedRef, se mantendrá reactivo
     */
    optionsUrl: ComputedRef<string> | string
  }
): SelectAsyncFilterFieldConfig {
  const { optionsUrl, ...rest } = config

  // Si es ComputedRef, crear una función que retorne el valor reactivo
  // Esto permite que FilterField pueda acceder al valor actualizado
  const urlGetter = typeof optionsUrl === 'string'
    ? optionsUrl
    : () => optionsUrl.value

  return {
    type: 'selectAsync',
    ...rest,
    optionsUrl: urlGetter
  }
}

/**
 * Helper para crear campos de filtro múltiple con composables de selects
 *
 * @example
 * ```ts
 * import { useGradesSelect } from '@/modules/shared/composables/selects'
 * import { createSelectAsyncMultipleField } from '@/modules/nadota/filters'
 *
 * const { optionsUrl } = useGradesSelect()
 *
 * const fields = [
 *   createSelectAsyncMultipleField({
 *     key: 'gradeIds',
 *     label: 'Grados',
 *     location: 'quick',
 *     optionsUrl: optionsUrl,
 *     maxSelections: 5
 *   })
 * ]
 * ```
 */
export function createSelectAsyncMultipleField(
  config: Omit<SelectAsyncMultipleFilterFieldConfig, 'type' | 'optionsUrl'> & {
    /**
     * URL del endpoint o ComputedRef<string> desde un composable
     * Si es ComputedRef, se mantendrá reactivo
     */
    optionsUrl: ComputedRef<string> | string
  }
): SelectAsyncMultipleFilterFieldConfig {
  const { optionsUrl, ...rest } = config

  // Si es ComputedRef, crear una función que retorne el valor reactivo
  const urlGetter = typeof optionsUrl === 'string'
    ? optionsUrl
    : () => optionsUrl.value

  return {
    type: 'selectAsyncMultiple',
    ...rest,
    optionsUrl: urlGetter
  }
}

/**
 * Helper para crear campos de filtro Meilisearch con composables
 *
 * @example
 * ```ts
 * import { useStudentMeilisearchSelect } from '@/modules/shared/composables/selects'
 * import { createSelectMeilisearchField } from '@/modules/nadota/filters'
 *
 * const meilisearchConfig = useStudentMeilisearchSelect()
 *
 * const fields = [
 *   createSelectMeilisearchField({
 *     key: 'studentId',
 *     label: 'Estudiante',
 *     location: 'quick',
 *     meilisearchComposable: meilisearchConfig
 *   })
 * ]
 * ```
 */
export function createSelectMeilisearchField(
  config: Omit<SelectMeilisearchFilterFieldConfig, 'type'> & {
    /**
     * Configuración de Meilisearch desde un composable
     */
    meilisearchComposable: MeilisearchSelectComposable
  }
): SelectMeilisearchFilterFieldConfig {
  const { meilisearchComposable, ...rest } = config

  return {
    type: 'selectMeilisearch',
    ...rest,
    indexName: meilisearchComposable.indexName,
    labelField: meilisearchComposable.labelField,
    valueField: meilisearchComposable.valueField,
    ...(meilisearchComposable.placeholder && { placeholder: meilisearchComposable.placeholder }),
    ...(meilisearchComposable.searchPlaceholder && {
      searchPlaceholder: meilisearchComposable.searchPlaceholder
    }),
    ...(meilisearchComposable.useSchoolFilter !== undefined && {
      useSchoolFilter: meilisearchComposable.useSchoolFilter
    })
  }
}

