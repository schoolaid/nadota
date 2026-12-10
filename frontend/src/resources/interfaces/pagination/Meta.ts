export interface Meta {
  current_page: number;
  from: number;
  path: string;
  per_page: string;
  to: number;
  /** Filas que cumplen el filtro (el API lo manda; con `perPage: 1` sirve de contador). */
  total?: number;
}
