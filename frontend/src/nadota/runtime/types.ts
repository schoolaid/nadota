/**
 * El contrato entre nadota y la app que lo usa (`createNadota(config)`).
 *
 * nadota va camino a un paquete compartido con schoolaid: no importa nada de la app. Todo lo que
 * necesita de ella entra por aquí, en un solo lugar de la app (`src/plugins/nadota.ts`).
 */
import type { Component, MaybeRefOrGetter } from 'vue'
import type { AxiosResponse } from 'axios'
import type { ExternalToast } from 'vue-sonner'

/** El cliente HTTP de la app (misma forma que `services/Api` de marketaid). */
export interface NadotaHttpClient {
  get<T = unknown>(url: string, params?: Record<string, unknown>, headers?: Record<string, string>): Promise<AxiosResponse<T>>
  post<T = unknown>(url: string, data?: unknown, headers?: Record<string, string>): Promise<AxiosResponse<T>>
  put<T = unknown>(url: string, data?: unknown, headers?: Record<string, string>): Promise<AxiosResponse<T>>
  patch<T = unknown>(url: string, data?: unknown): Promise<AxiosResponse<T>>
  delete<T = unknown>(url: string, params?: Record<string, unknown>, headers?: Record<string, string>): Promise<AxiosResponse<T>>
  getBlob(url: string, params?: Record<string, unknown>, headers?: Record<string, string>): Promise<AxiosResponse<Blob>>
}

/**
 * Lo que nadota usa de la instancia de vue-i18n de la app. Métodos (no propiedades) a propósito:
 * así la instancia real, con sus sobrecargas, se asigna sin casts.
 */
export interface NadotaI18n {
  global: {
    t(key: string, named?: Record<string, unknown>, plural?: number): string
    te(key: string, locale?: string): boolean
    /** String en modo legacy (el de marketaid); ref en modo composition. */
    locale: string | { value: string }
    mergeLocaleMessage(locale: string, message: Record<string, unknown>): void
  }
}

/** Carga perezosa de un `.vue` (lo que devuelve `import.meta.glob`). */
export type ComponentLoader = () => Promise<unknown>

/** Ruta del archivo (`/src/modules/x/views/Y.vue`) → su carga. */
export type ComponentMap = Record<string, ComponentLoader>

/** Qué estaba haciendo nadota cuando falló (schoolaid distingue crear de una acción). */
export type ErrorOrigin = 'create' | 'update' | 'delete' | 'action' | 'query' | 'other'

export interface ErrorContext {
  statusCode?: number
  body?: unknown
  origin: ErrorOrigin
}

/**
 * - `{ handled: true }`: el handler ya avisó a su manera; nadota no muestra nada.
 * - `{ toast }`: nadota muestra su aviso de siempre con estas opciones extra.
 * - `undefined`: no le toca; sigue el siguiente handler o el aviso de siempre.
 */
export type ErrorHandlerResult = { handled: true } | { toast: ExternalToast } | undefined

/** Error de dominio de la app (p. ej. caja sin turno abierto, colegio requerido en schoolaid). */
export type NadotaErrorHandler = (error: unknown, ctx: ErrorContext) => ErrorHandlerResult

/** Un 5xx reportado: la referencia que se le muestra al usuario (null si no hay). */
export interface ServerErrorReport {
  reference: string | null
}

/** Reporta un 5xx de guardar o cargar un recurso (Sentry en schoolaid; marketaid no lo usa). */
export type NadotaErrorReporter = (
  error: unknown,
  ctx: { operation: 'save' | 'load'; statusCode: number },
) => ServerErrorReport | void

export type UsePageTitle = (title: MaybeRefOrGetter<string | null | undefined>) => void

/**
 * Vistas propias de un recurso que pone la app, no el backend: la ficha (`show`) y la edición
 * (`update`), por nombre del recurso (`resourceName` de la ruta). Un override que mande el backend
 * en `info.components` gana; esto solo reemplaza a las vistas genéricas.
 */
export interface ResourceViewLoaders {
  show?: ComponentLoader
  update?: ComponentLoader
}

export type ResourceViewKind = keyof ResourceViewLoaders

/** Qué guardó una pantalla de resources: crear, editar o restaurar. */
export type NadotaSaveOperation = 'create' | 'update' | 'restore'

export interface NadotaSavedContext {
  resourceName: string
  operation: NadotaSaveOperation
}

/**
 * Se llama después de que una pantalla de resources guardó (crear/editar) o restauró un registro, con
 * el registro que devolvió el servidor (`data` de la respuesta; `null` si no vino). No se espera: la
 * pantalla sigue (aviso, navegación) sin aguardarlo, y si falla solo se registra en consola.
 */
export type NadotaOnSaved = (record: unknown, context: NadotaSavedContext) => void | Promise<void>

/**
 * Texto de la confirmación de restaurar un registro de un recurso. Una función, para que se traduzca
 * al pedirlo (sigue el idioma actual).
 */
export type NadotaRestoreConfirmText = () => string

/** Lo que devuelve la subida de una imagen (forma de `imageUploadService` de marketaid). */
export interface NadotaImageUploadResponse {
  success: boolean
  message: string
  data: {
    id?: number
    url: string
    path: string
    filename: string
  }
}

export interface NadotaImageUploadOptions {
  visibility?: 'public' | 'private'
  folder?: string
  context?: string
}

/**
 * Sube una imagen que se pega, se suelta o se elige en el editor de texto enriquecido (RichText) y
 * devuelve su URL pública. Es de la app porque el endpoint es suyo (en marketaid,
 * `attachment-hub-api/file`).
 */
export type NadotaImageUploader = (
  file: File,
  options: NadotaImageUploadOptions,
) => Promise<NadotaImageUploadResponse>

export interface NadotaConfig {
  /** Obligatorio. Getter para no fijar el cliente al configurar. */
  http: () => NadotaHttpClient
  /** Obligatorio. La instancia de vue-i18n de la app; nadota le suma sus textos. */
  i18n: NadotaI18n
  /** Zona horaria del market/colegio. Default: la del navegador. */
  timezone?: () => string
  /** Piezas custom de la app (vistas, componentes, fields); se carga la primera vez que hace falta. */
  components?: () => Promise<ComponentMap>
  /** Fields del detalle por nombre (`->component('<Nombre>')` en el backend) → ruta del `.vue`. */
  showFields?: Record<string, string>
  /** Vistas propias por recurso (`resourceName` → `{ show, update }`). Default: ninguna. */
  resourceViews?: Record<string, ResourceViewLoaders>
  errors?: {
    handlers?: NadotaErrorHandler[]
    report?: NadotaErrorReporter
  }
  /** Envoltorio de las pantallas de resources. Default: un `div`. */
  layout?: Component
  /** Pone el título del registro (breadcrumb/pestaña). Default: no hace nada. */
  usePageTitle?: UsePageTitle
  /** Después de crear, editar o restaurar un registro (ver `NadotaOnSaved`). Default: nada. */
  onSaved?: NadotaOnSaved
  /**
   * Texto de la confirmación de restaurar por recurso (`resourceName` → texto), cuando el genérico
   * («volverá a estar activo») no es verdad para ese recurso. Default: ninguno.
   */
  restoreConfirmText?: Record<string, NadotaRestoreConfirmText>
  /**
   * Sube las imágenes del editor de texto enriquecido (ver `NadotaImageUploader`). Default: ninguna;
   * el editor avisa que no se pudo subir la imagen (insertar por URL sigue funcionando).
   */
  uploadImage?: NadotaImageUploader
}

/** `NadotaConfig` con los defaults aplicados: todas las claves presentes. */
export interface ResolvedNadotaConfig {
  http: () => NadotaHttpClient
  i18n: NadotaI18n
  timezone: () => string
  components: () => Promise<ComponentMap>
  showFields: Record<string, string>
  resourceViews: Record<string, ResourceViewLoaders>
  errors: {
    handlers: NadotaErrorHandler[]
    report: NadotaErrorReporter | undefined
  }
  layout: Component
  usePageTitle: UsePageTitle
  onSaved: NadotaOnSaved | undefined
  restoreConfirmText: Record<string, NadotaRestoreConfirmText>
  uploadImage: NadotaImageUploader
}
