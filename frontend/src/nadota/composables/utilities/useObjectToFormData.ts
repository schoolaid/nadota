/**
 * Copia de nadota de `shared/composables/useObjectToFormData` de la app (fase 1: nadota no importa la
 * app). Pura, con `unknown` en vez de `any`; si se cambia una, cambiar la otra.
 */
import { unref } from 'vue'

export function useObjectToFormData(data: Record<string, unknown>) {
  const formData = new FormData()

  function appendFormData(key: string, value: unknown) {
    // Handle null/undefined - skip or append empty
    if (value === null || value === undefined) {
      formData.append(key, '')
      return
    }

    // Handle File objects
    if (value instanceof File) {
      formData.append(key, value)
      return
    }

    // Handle Blob objects
    if (value instanceof Blob) {
      formData.append(key, value)
      return
    }

    // Handle Date objects
    if (value instanceof Date) {
      formData.append(key, value.toISOString())
      return
    }

    // Handle arrays
    if (Array.isArray(value)) {
      if (value.length === 0) {
        // For empty arrays, send empty indicator
        formData.append(key, '[]')
        return
      }

      value.forEach((item, index) => {
        appendFormData(`${key}[${index}]`, item)
      })
      return
    }

    // Handle plain objects
    if (typeof value === 'object') {
      const keys = Object.keys(value)
      if (keys.length === 0) {
        formData.append(key, '{}')
        return
      }

      for (const subKey of keys) {
        appendFormData(`${key}[${subKey}]`, (value as Record<string, unknown>)[subKey])
      }
      return
    }

    // Handle primitives (string, number, boolean)
    if (typeof value === 'boolean') {
      formData.append(key, value ? '1' : '0')
      return
    }

    formData.append(key, String(value))
  }

  const unwrappedData = unref(data)
  for (const key of Object.keys(unwrappedData)) {
    appendFormData(key, unwrappedData[key])
  }

  return formData
}