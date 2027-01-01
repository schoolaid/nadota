import type { Plugin } from 'vite'

export interface BrandOpeningOptions {
  /** `stored` (por defecto) sigue el tema guardado del panel; `light` es para un panel sin modo oscuro. */
  theme?: 'stored' | 'light'
  /** Lo que se lee si a los 12 segundos la app no ha abierto. */
  slowText?: string
  reloadText?: string
}

export function brandOpening(options?: BrandOpeningOptions): Plugin
