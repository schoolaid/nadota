/**
 * La carita de SchoolAid como texto SVG. Es un `.mjs` suelto porque también lo lee el plugin de Vite
 * que pinta la capa de apertura (`vite.mjs`), antes de que exista Vue. La animación vive en `face.css`.
 */

export const FACE_VIEWBOX = '352 499 1204 968'

/** Id de la capa que cubre la página mientras abre la app. */
export const OPENING_ID = 'brand-opening'

const [VIEW_X, VIEW_Y, VIEW_WIDTH, VIEW_HEIGHT] = FACE_VIEWBOX.split(' ').map(Number)

const SMILE =
  'M550 1170c-5 2-5 4 4 26 20 50 55 100 100 140 13 12 51 40 59 44 1 0 5 2 9 5 3 2 10 6 14 8 4 2 8 4 9 4 4 2 24 12 31 14 24 10 31 12 54 18 2 1 8 3 12 3 4 1 10 3 14 3 6 2 15 3 32 6 28 5 76 5 113 2 34-3 83-14 112-25 3-1 7-3 9-3 16-7 48-22 62-30 4-3 8-5 9-5 4-2 19-13 35-24 34-26 58-51 84-87 7-10 9-13 14-21 1-3 4-7 6-10 7-13 16-31 22-48 6-16 6-16 4-18-2-3-2-3-61-3-33 0-61 0-61 1-1 0-4 3-6 7-21 38-56 74-95 99-2 0-3 1-4 2-1 0-3 2-6 4-23 15-73 33-111 40-34 5-82 6-107 2-3 0-10-2-16-3-46-7-92-26-135-56-32-22-63-56-81-89-2-3-4-7-4-7-3-2-118-1-121 1'

/** El recorrido de la sonrisa: un trazo ancho que hace de máscara y la va descubriendo. */
const SMILE_LINE =
  'M519 1150c4 4 13 12 27 24 14 12 39 37 58 51 19 14 39 16 58 31 19 14 39 39 58 54 19 15 39 26 58 36 19 9 39 17 58 23 19 6 39 10 58 13 19 2 39 4 58 4 20 0 40-2 59-4 20-3 39-8 58-13 19-6 39-13 58-23 19-10 39-21 58-36 19-16 39-40 58-54 19-14 39-17 58-30 19-14 44-39 58-52 14-13 22-20 27-24'
const SMILE_LINE_WIDTH = 334

/** Centro y radio de cada ojo. Lo de adentro se dibuja con radio 1 y se escala. */
const EYES = [[647, 793, 273.5], [1259, 793, 273.5]]
const EYE_OPEN = [0.57, 0.598]
const PUPIL = 'M0.0525 -0.4142A0.36 0.36 0 1 1 -0.1425 -0.1357A0.17 0.17 0 0 0 0.0525 -0.4142Z'

const eye = ([x, y, radius]) =>
  `<g transform="translate(${x} ${y}) scale(${radius})"><circle r="1"/>` +
  `<g class="brand-face-lid"><ellipse class="brand-face-open" rx="${EYE_OPEN[0]}" ry="${EYE_OPEN[1]}"/>` +
  `<g class="brand-face-pupil"><path d="${PUPIL}"/></g></g></g>`

/**
 * `id` nombra la máscara de la sonrisa: no se puede repetir en la página, o una carita se queda sin
 * boca cuando la otra se va. `size` es el ancho en px.
 */
export function faceSvg({ id, size, moving = true }) {
  const height = Math.round((size * VIEW_HEIGHT * 100) / VIEW_WIDTH) / 100
  return (
    `<svg class="brand-face" viewBox="${FACE_VIEWBOX}" width="${size}" height="${height}"` +
    ` aria-hidden="true" focusable="false"${moving ? ' data-moving' : ''}>` +
    `<mask id="${id}" maskUnits="userSpaceOnUse" x="${VIEW_X}" y="${VIEW_Y}" width="${VIEW_WIDTH}" height="${VIEW_HEIGHT}">` +
    `<path class="brand-face-line" d="${SMILE_LINE}" pathLength="1" fill="none" stroke="#fff"` +
    ` stroke-width="${SMILE_LINE_WIDTH}" stroke-dasharray="1 2"/></mask>` +
    `<path d="${SMILE}" mask="url(#${id})"/>${EYES.map(eye).join('')}</svg>`
  )
}
