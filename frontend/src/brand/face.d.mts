export const FACE_VIEWBOX: string
export const OPENING_ID: string

export interface FaceOptions {
  /** Id de la máscara de la sonrisa; único en la página. */
  id: string
  /** Ancho en px. */
  size: number
  /** `true` si no se dice: la sonrisa se dibuja, parpadea y mira a un lado, en bucle. */
  moving?: boolean
}

export function faceSvg(options: FaceOptions): string
