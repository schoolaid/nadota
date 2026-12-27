/**
 * Avisos de nadota: vue-sonner con las mismas duraciones que `useSonner` de la app (fase 1: nadota no
 * importa la app; las dos montan el `<Toaster>` de vue-sonner). Un texto largo se queda hasta que lo cierren.
 */
import { toast, type ExternalToast } from 'vue-sonner'
import { noticeOptions } from '@/modules/nadota/utils/noticeOptions'

export function useNotify() {
  const success = (message: string, options?: ExternalToast) => toast.success(message, { duration: 4000, ...noticeOptions(message, options) })
  const error = (message: string, options?: ExternalToast) => toast.error(message, { duration: 5000, ...noticeOptions(message, options) })
  const info = (message: string, options?: ExternalToast) => toast.info(message, { duration: 4000, ...noticeOptions(message, options) })
  const warning = (message: string, options?: ExternalToast) => toast.warning(message, { duration: 4000, ...noticeOptions(message, options) })
  const loading = (message: string, options?: ExternalToast) => toast.loading(message, { ...options })
  const promise = toast.promise
  const custom = (message: string, options?: ExternalToast) => toast(message, options)
  const dismiss = (id?: string | number) => toast.dismiss(id)

  return { success, error, info, warning, loading, promise, custom, dismiss }
}
