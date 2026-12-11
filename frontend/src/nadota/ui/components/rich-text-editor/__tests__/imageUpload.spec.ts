import { afterEach, describe, expect, it, vi } from 'vitest'
import { configureNadotaForTest } from '@/modules/nadota/runtime/testing'
import { resetNadota } from '@/modules/nadota/runtime'
import { uploadImage, uploadImageFromUrl, validateImage } from '../imageUpload'

afterEach(() => resetNadota())

const file = (type = 'image/png', size = 10) => new File([new Uint8Array(size)], 'foto.png', { type })

describe('imágenes del RichTextEditor del paquete', () => {
  it('sube con el `uploadImage` del contrato, público por defecto y con folder/context', async () => {
    const response = { success: true, message: '', data: { id: 7, url: 'https://cdn/x.png', path: '', filename: 'foto.png' } }
    const upload = vi.fn().mockResolvedValue(response)
    configureNadotaForTest({ uploadImage: upload })
    const f = file()

    await expect(uploadImage(f, { folder: 'notes', context: 'item' })).resolves.toEqual(response)
    expect(upload).toHaveBeenCalledWith(f, { visibility: 'public', folder: 'notes', context: 'item' })
  })

  it('respeta una visibility explícita', async () => {
    const upload = vi.fn().mockResolvedValue({ success: true, message: '', data: { url: '', path: '', filename: '' } })
    configureNadotaForTest({ uploadImage: upload })
    await uploadImage(file(), { visibility: 'private' })
    expect(upload.mock.calls[0]?.[1]).toEqual({ visibility: 'private' })
  })

  it('sin `uploadImage` en el contrato la subida falla con un error claro', async () => {
    configureNadotaForTest()
    await expect(uploadImage(file())).rejects.toThrow('nadota: la app no configuró `uploadImage` en createNadota')
  })

  it('pegar una URL no sube nada: la devuelve tal cual', async () => {
    configureNadotaForTest()
    await expect(uploadImageFromUrl('https://ejemplo.com/a.jpg')).resolves.toEqual({
      success: true,
      message: '',
      data: { url: 'https://ejemplo.com/a.jpg', path: '', filename: '' },
    })
  })

  it('valida tipo y tamaño como el panel (5 MB)', () => {
    expect(validateImage(file('image/webp'))).toEqual({ valid: true })
    expect(validateImage(file('application/pdf')).valid).toBe(false)
    expect(validateImage(file('image/png', 5 * 1024 * 1024 + 1))).toEqual({ valid: false, error: 'La imagen no debe superar los 5MB' })
  })
})
