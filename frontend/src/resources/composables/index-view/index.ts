/**
 * Composables para ResourceIndex
 *
 * Esta carpeta contiene todos los composables relacionados con la vista Index
 * de Resources. Está organizada para facilitar el mantenimiento y la extensión.
 *
 * Estructura:
 * - useResourceIndex: Composable unificado (recomendado) - una sola request para config
 * - useResourceIndexRepository: Repository de Nadota para el index
 * - useResourceIndexConfig: Configuración del IndexView (usa endpoint /config)
 * - useResourceIndexActions: Row actions (ver, editar, eliminar, etc.)
 * - useResourceIndexBulkActions: Bulk actions (acciones sobre múltiples items)
 * - useResourceIndexFilters: Configuración de filtros dinámicos
 */

// Composable unificado (recomendado)
export { useResourceIndex } from './useResourceIndex'

// Composables individuales
export { useResourceIndexRepository } from './useResourceIndexRepository'
export { useResourceIndexConfig } from './useResourceIndexConfig'
export { useResourceIndexActions } from './useResourceIndexActions'
export { useResourceIndexBulkActions } from './useResourceIndexBulkActions'
export { useResourceIndexFilters } from './useResourceIndexFilters'
