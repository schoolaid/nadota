export interface BrandOpeningOptions {
  /** `stored` (por defecto) sigue el tema guardado del panel; `light` es para un panel sin modo oscuro. */
  theme?: 'stored' | 'light'
  /** Lo que se lee si a los 12 segundos la app no ha abierto. */
  slowText?: string
  reloadText?: string
}

/**
 * Un plugin de Vite. La forma va escrita aquí, sin importar `vite`: el paquete no lo declara y una
 * instalación estricta no encontraría el tipo.
 */
export interface BrandOpeningPlugin {
  name: string
  transformIndexHtml: { order: 'post'; handler: (html: string) => string }
}

export function brandOpening(options?: BrandOpeningOptions): BrandOpeningPlugin
