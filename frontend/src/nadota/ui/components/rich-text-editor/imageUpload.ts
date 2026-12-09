/**
 * Imágenes del editor de texto enriquecido del paquete. Copia de `shared/services/imageUploadService`
 * del panel de marketaid, salvo la subida: el endpoint es de la app, así que la pone la app en el
 * contrato (`createNadota({ uploadImage })`).
 */
import { nadotaUploadImage } from '@/modules/nadota/runtime'
import type { NadotaImageUploadOptions, NadotaImageUploadResponse } from '@/modules/nadota/runtime'

export type ImageUploadResponse = NadotaImageUploadResponse
export type ImageUploadOptions = NadotaImageUploadOptions

export const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/gif',
  'image/webp',
]

/**
 * Tamaño máximo de imagen (5MB)
 */
export const MAX_IMAGE_SIZE = 5 * 1024 * 1024

export function validateImage(file: File): { valid: boolean; error?: string } {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return {
      valid: false,
      error: 'El archivo debe ser una imagen (jpeg, jpg, png, gif o webp)',
    }
  }

  if (file.size > MAX_IMAGE_SIZE) {
    return {
      valid: false,
      error: 'La imagen no debe superar los 5MB',
    }
  }

  return { valid: true }
}

/** Sube la imagen con el `uploadImage` de la app (por defecto, `visibility: 'public'`). */
export function uploadImage(
  file: File,
  options: ImageUploadOptions = {},
): Promise<ImageUploadResponse> {
  return nadotaUploadImage()(file, { visibility: 'public', ...options })
}

/**
 * Pegar una URL no vuelve a subir la imagen: el editor inserta la URL provista tal cual (igual que
 * en el panel de marketaid).
 */
export async function uploadImageFromUrl(
  url: string,
  _options: ImageUploadOptions = {},
): Promise<ImageUploadResponse> {
  return {
    success: true,
    message: '',
    data: { url, path: '', filename: '' },
  }
}
