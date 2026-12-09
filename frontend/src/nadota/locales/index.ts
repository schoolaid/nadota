/**
 * Textos del motor (nadota + resources). `createNadota` los suma al i18n de la app, así la app no
 * tiene que saber de ellos. Los textos de recursos concretos (`cycleResource.*`…) y el menú son de la
 * app y siguen en `src/locales/<l>/nadota-<l>.json` y `nadota-menu-<l>.json`.
 *
 * Se mudaron de `src/locales/` sin tocar el contenido: cada archivo sigue fusionándose en el mismo
 * locale de antes.
 *
 * `ui.json` (`nadotaUi.*`): los textos de los componentes de UI del paquete (`ui/components`), con los
 * mismos textos que tenían en la app (`shared.*`, `common.*`).
 */
import nadotaUtilsEn from './en/nadota-utils.json'
import nadotaUtilsEs from './es/nadota-utils.json'
import nadotaCommonEn from './en/nadota-common.json'
import nadotaCommonEs from './es/nadota-common.json'
import engineEn from './en/engine.json'
import engineEs from './es/engine.json'
import uiEn from './en/ui.json'
import uiEs from './es/ui.json'
import resourcesEn from '../../resources/locales/en/resources.json'
import resourcesEs from '../../resources/locales/es/resources.json'

export const engineMessages: Record<'en' | 'es', Record<string, unknown>[]> = {
  en: [nadotaUtilsEn, nadotaCommonEn, resourcesEn, engineEn, uiEn],
  es: [nadotaUtilsEs, nadotaCommonEs, resourcesEs, engineEs, uiEs],
}
