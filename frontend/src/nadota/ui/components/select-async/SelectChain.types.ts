export type SelectChainType =
  | 'async'
  | 'async-multiple'
  | 'meilisearch'
  | 'meilisearch-multiple'
  | 'morph'

export type EmitBehavior = 'last-only' | 'all' | 'custom'

export interface SelectChainItem {
  key: string                    // Identificador único: 'grade', 'group', 'student'
  type: SelectChainType          // Tipo de select a renderizar
  optionsUrl: string             // URL base para obtener opciones
  placeholder?: string           // Placeholder del select
  label?: string                 // Label del select
  filterParam?: string           // Parámetro para filtrar: 'grade_id', 'group_id'
  dependsOn?: string             // Key del select del que depende
  optional?: boolean             // Si es opcional, no bloquea los siguientes
  clearable?: boolean            // Si se puede limpiar el valor
  disabled?: boolean             // Si está deshabilitado
  searchPlaceholder?: string     // Placeholder del campo de búsqueda
  noDataText?: string            // Texto cuando no hay datos
  loadingText?: string           // Texto de carga

  // Props específicas de async
  searchDebounce?: number        // Debounce para búsqueda (ms)
  minSearchLength?: number       // Mínimo de caracteres para buscar
  autoFetch?: boolean            // Si debe cargar automáticamente
  preload?: boolean              // Si debe precargar opciones
  enableCache?: boolean          // Si debe usar cache
  staleTime?: number             // Tiempo de cache válido (ms)
  cacheTime?: number             // Tiempo de cache en memoria (ms)

  // Props específicas de multiple
  maxItems?: number              // Máximo de items seleccionables

  // Props específicas de morph
  morphTypes?: Array<{           // Tipos para select morph
    value: string
    label: string
    optionsUrl?: string
  }>
  baseUrl?: string               // URL base para morph

  // Props específicas de meilisearch
  indexUid?: string              // UID del índice Meilisearch
  searchableAttributes?: string[] // Atributos buscables
  displayAttribute?: string      // Atributo a mostrar
  valueAttribute?: string        // Atributo para el valor
  host?: string                  // Host de Meilisearch
  apiKey?: string                // API Key de Meilisearch
}

export interface SelectChainConfig {
  selects: SelectChainItem[]     // Array de selects en orden
  emitBehavior: EmitBehavior     // Comportamiento de emisión
  emitKeys?: string[]            // Para 'custom': ['grade', 'student']
  layout?: 'vertical' | 'horizontal' | 'grid' // Layout de los selects
  spacing?: 'tight' | 'normal' | 'relaxed' // Espaciado entre selects
}

export interface SelectChainValue {
  [key: string]: string | number | (string | number)[] | null | { type: string | null, id: string | number | null }
}
