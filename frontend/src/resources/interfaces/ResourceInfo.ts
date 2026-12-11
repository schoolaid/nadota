/**
 * Configuración de búsqueda global del recurso
 */
export interface ResourceSearchConfig {
  /**
   * Key del parámetro de búsqueda a enviar a la API
   * @example 'globalSearch'
   */
  key: string;

  /**
   * Si la búsqueda está habilitada
   */
  enabled: boolean;
}

/**
 * Configuración de selección de filas
 */
export interface ResourceSelectionConfig {
  /**
   * Si muestra checkbox en cada fila
   * @default false
   */
  showRowCheckbox: boolean;

  /**
   * Si muestra checkbox "seleccionar todos" en el header
   * @default false
   */
  showSelectAll: boolean;
}

export interface ResourceInfo {
  key: string;
  title: string;
  perPage: number;
  allowedPerPage: number[];
  allowedSoftDeletes: boolean;
  canCreate: boolean;
  components?: {
    index?: string;
    show?: string;
    create?: string;
    update?: string;
    delete?: string;
  };
  /**
   * Configuración de búsqueda global
   */
  search?: ResourceSearchConfig;
  /**
   * Configuración de selección de filas
   */
  selection?: ResourceSelectionConfig;
}