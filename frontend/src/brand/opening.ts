import { OPENING_ID } from './face.mjs'

/** Lo que tarda en irse la capa; el fundido está en `vite.mjs`, junto con sus estilos. */
const LEAVE_MS = 220

const layer = () => document.getElementById(OPENING_ID)

/** `true` mientras la capa con la que abre la app sigue cubriendo la página. */
export function isOpening(): boolean {
  return layer() !== null
}

/** Funde la capa de apertura y la quita. Sin capa no hace nada, y se puede llamar más de una vez. */
export function leaveOpening(): void {
  const opening = layer()
  if (!opening || opening.dataset.leaving !== undefined) return
  opening.dataset.leaving = ''
  setTimeout(() => opening.remove(), LEAVE_MS)
}
