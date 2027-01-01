import { readFileSync } from 'node:fs'
import { faceSvg, OPENING_ID } from './face.mjs'

const APP = /<div\b[^>]*\sid=["']app["'][^>]*>/
const HEAD = /<head\b[\s\S]*?<\/head>/
const STYLESHEET = /[ \t]*<link\b[^>]*\srel=["']?stylesheet["']?[^>]*>\n?/g

/** Quita comentarios y espacios: esto viaja en cada carga de la página. */
const css = (name) =>
  readFileSync(new URL(name, import.meta.url), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/ ?([{};,]) ?|(:) /g, '$1$2')
    .replaceAll(';}', '}')
    .trim()

/** El tema que guardó el panel (`useColorMode`), antes de que cargue. Sin permiso para leerlo, claro. */
const STORED_THEME =
  "<script>try{var t=localStorage.getItem('vueuse-color-scheme');" +
  "if(t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme:dark)').matches))" +
  "document.currentScript.parentNode.dataset.dark=''}catch(e){}</script>"

/**
 * Pinta la carita de SchoolAid desde el primer momento, sin esperar al CSS ni al JavaScript del panel.
 * Las hojas de estilo se mudan detrás de la capa: en `<head>` frenan el primer pintado de la página.
 * El panel la quita con `leaveOpening()` cuando ya tiene qué enseñar.
 */
export function brandOpening({
  theme = 'stored',
  slowText = 'Está tardando más de lo normal',
  reloadText = 'Recargar',
} = {}) {
  const layer =
    `<!--brand-opening--><style>${css('./face.css')}${css('./opening.css')}</style>` +
    `<div id="${OPENING_ID}">${theme === 'stored' ? STORED_THEME : ''}` +
    faceSvg({ id: `${OPENING_ID}-mask`, size: 104 }) +
    `<p>${slowText}. <a href="">${reloadText}</a></p></div><!--/brand-opening-->`

  return {
    name: OPENING_ID,
    transformIndexHtml: {
      // Después de Vite, que es quien agrega el <link> del CSS compilado.
      order: 'post',
      handler(html) {
        if (!APP.test(html)) {
          throw new Error(`[${OPENING_ID}] no encuentro <div id="app"> en el index.html`)
        }
        const sheets = []
        return html
          .replace(HEAD, (head) => head.replace(STYLESHEET, (link) => (sheets.push(link.trim()), '')))
          .replace(APP, (app) => [layer, ...sheets, app].join('\n    '))
      },
    },
  }
}
