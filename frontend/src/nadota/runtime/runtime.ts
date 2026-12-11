/**
 * Runtime de nadota: guarda la config del contrato en un singleton de módulo.
 *
 * Hace falta además de `provide/inject` porque mucho código de nadota corre fuera de `setup`
 * (errorHandler, repositorios, adapters). Los componentes pueden usar `useNadota()`; el resto, los
 * accesores (`nadotaHttp()`, `nadotaT()`…), que fallan con un error claro si la app no configuró nadota.
 */
import { defineComponent, h, inject, type InjectionKey, type Plugin } from 'vue'
import { engineMessages } from '../locales'
import type {
  ComponentLoader,
  ComponentMap,
  NadotaConfig,
  NadotaErrorHandler,
  NadotaErrorReporter,
  NadotaHttpClient,
  NadotaI18n,
  NadotaImageUploader,
  NadotaSavedContext,
  ResolvedNadotaConfig,
  ResourceViewKind,
  UsePageTitle,
} from './types'

const NOT_CONFIGURED =
  'nadota sin configurar: falta app.use(createNadota(...)) en main.ts (ver src/plugins/nadota.ts)'

export const NADOTA_KEY: InjectionKey<ResolvedNadotaConfig> = Symbol('nadota')

/** Layout por defecto: solo envuelve la pantalla (los atributos caen en el `div`). */
const DefaultLayout = defineComponent({
  name: 'NadotaDefaultLayout',
  setup(_, { slots }) {
    return () => h('div', slots.default?.())
  },
})

const browserTimezone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone

/** Sin `uploadImage` en el contrato: la subida falla con un error claro (el editor lo avisa). */
const noImageUploader: NadotaImageUploader = () =>
  Promise.reject(new Error('nadota: la app no configuró `uploadImage` en createNadota'))

let current: ResolvedNadotaConfig | null = null
let componentsPromise: Promise<ComponentMap> | null = null

function resolveConfig(config: NadotaConfig): ResolvedNadotaConfig {
  if (typeof config?.http !== 'function') {
    throw new Error('createNadota: falta `http` (getter del cliente HTTP de la app)')
  }
  if (!config.i18n?.global) {
    throw new Error('createNadota: falta `i18n` (la instancia de vue-i18n de la app)')
  }
  return {
    http: config.http,
    i18n: config.i18n,
    timezone: config.timezone ?? browserTimezone,
    components: config.components ?? (async () => ({})),
    showFields: config.showFields ?? {},
    resourceViews: config.resourceViews ?? {},
    errors: {
      handlers: config.errors?.handlers ?? [],
      report: config.errors?.report,
    },
    layout: config.layout ?? DefaultLayout,
    usePageTitle: config.usePageTitle ?? (() => {}),
    onSaved: config.onSaved,
    restoreConfirmText: config.restoreConfirmText ?? {},
    uploadImage: config.uploadImage ?? noImageUploader,
  }
}

/**
 * Configura nadota y suma los textos del motor al i18n de la app. Llamarla otra vez (HMR, tests)
 * reemplaza la config; volver a fusionar los mismos textos no cambia nada.
 */
export function configureNadota(config: NadotaConfig): void {
  current = resolveConfig(config)
  componentsPromise = null
  for (const [locale, messages] of Object.entries(engineMessages)) {
    for (const message of messages) current.i18n.global.mergeLocaleMessage(locale, message)
  }
}

/** Plugin de Vue: `app.use(createNadota(config))` en `main.ts`, después de instalar i18n. */
export function createNadota(config: NadotaConfig): Plugin {
  return {
    install(app) {
      configureNadota(config)
      app.provide(NADOTA_KEY, current as ResolvedNadotaConfig)
    },
  }
}

/** Solo para tests. */
export function resetNadota(): void {
  current = null
  componentsPromise = null
}

function config(): ResolvedNadotaConfig {
  if (!current) throw new Error(NOT_CONFIGURED)
  return current
}

/** La config dentro de un componente (inject, o el singleton si no hay provide). */
export function useNadota(): ResolvedNadotaConfig {
  return inject(NADOTA_KEY, null) ?? config()
}

export const nadotaHttp = (): NadotaHttpClient => config().http()

export const nadotaI18n = (): NadotaI18n => config().i18n

export function nadotaT(key: string, named?: Record<string, unknown>): string {
  const { t } = config().i18n.global
  return named ? t(key, named) : t(key)
}

export const nadotaTe = (key: string): boolean => config().i18n.global.te(key)

/** El locale actual como string (`'es-ES'` si queda vacío, igual que el store de timezone). */
export function nadotaLocale(): string {
  const { locale } = config().i18n.global
  const value = typeof locale === 'string' ? locale : locale?.value
  return String(value ?? '') || 'es-ES'
}

export const nadotaTimezone = (): string => config().timezone()

export const nadotaUploadImage = (): NadotaImageUploader => config().uploadImage

export const nadotaShowFields = (): Record<string, string> => config().showFields

/**
 * Avisa a la app (`onSaved`) que se guardó o restauró un registro. No se espera ni puede romper la
 * pantalla: un error del hook (síncrono o la promesa rechazada) solo se registra en consola.
 */
export function notifyNadotaSaved(record: unknown, context: NadotaSavedContext): void {
  const hook = config().onSaved
  if (!hook) return
  try {
    void Promise.resolve(hook(record ?? null, context)).catch((error: unknown) => {
      console.error('nadota onSaved falló', error)
    })
  } catch (error) {
    console.error('nadota onSaved falló', error)
  }
}

/** El texto propio de la confirmación de restaurar para un recurso, si la app puso uno. */
export function nadotaRestoreConfirmText(resourceName: string | undefined): string | undefined {
  if (!resourceName) return undefined
  const texts = config().restoreConfirmText
  if (!Object.prototype.hasOwnProperty.call(texts, resourceName)) return undefined
  return texts[resourceName]?.() || undefined
}

/** La vista propia que la app pone para la ficha o la edición de un recurso, si hay. */
export function nadotaResourceView(resourceName: string | undefined, kind: ResourceViewKind): ComponentLoader | undefined {
  if (!resourceName) return undefined
  const views = config().resourceViews
  return Object.prototype.hasOwnProperty.call(views, resourceName) ? views[resourceName]?.[kind] : undefined
}

/**
 * El mapa de piezas custom de la app. Se pide una sola vez; si la carga falla (p. ej. un chunk
 * borrado tras un deploy), el siguiente pedido reintenta.
 */
export function nadotaComponents(): Promise<ComponentMap> {
  if (!componentsPromise) {
    const pending = config().components()
    componentsPromise = pending
    pending.catch(() => {
      if (componentsPromise === pending) componentsPromise = null
    })
  }
  return componentsPromise
}

export const nadotaErrorHandlers = (): NadotaErrorHandler[] => config().errors.handlers

export const nadotaErrorReporter = (): NadotaErrorReporter | undefined => config().errors.report

export const nadotaLayout = () => config().layout

export const nadotaUsePageTitle = (): UsePageTitle => config().usePageTitle
