import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createI18n } from 'vue-i18n'
import { ownServerText } from '../ownServerText'
import { configureNadotaForTest } from '../../runtime/testing'
import { resetNadota } from '../../runtime'

const inLanguage = (locale: 'es' | 'en') =>
  configureNadotaForTest({
    i18n: createI18n({ locale, messages: { es: {}, en: {} }, missingWarn: false, fallbackWarn: false }),
  })

afterEach(() => resetNadota())

/** Texto del servidor, el nuestro en cada idioma, y el archivo del paquete que lo manda (Laravel: ninguno). */
const TEXTS = [
  ['Resource not found.', 'No se encontró este registro. Puede que lo hayan eliminado.', 'This record was not found. It may have been deleted.', 'Services/ActionExecutionService.php'],
  ['The selected resources were not found.', 'No se encontraron los registros elegidos. Puede que los hayan eliminado.', 'The selected records were not found. They may have been deleted.', 'Services/ActionExecutionService.php'],
  ['You are not authorized to run this action on the selected resources.', 'No tienes permiso para hacer esto.', "You don't have permission to do this.", 'Services/ActionExecutionService.php'],
  ['Action not found.', 'Esta acción ya no está disponible para este registro.', 'This action is no longer available for this record.', 'Controllers/ActionController.php'],
  ['No resources selected.', 'Elige al menos un registro.', 'Choose at least one record.', 'Controllers/ActionController.php'],
  ['Action executed successfully.', 'Acción completada', 'Action completed', 'Services/ActionExecutionService.php'],
  ['This action is unauthorized.', 'No tienes permiso para hacer esto.', "You don't have permission to do this.", null],
  ['No query results for model [App\\Models\\Item] 7', 'No se encontró este registro. Puede que lo hayan eliminado.', 'This record was not found. It may have been deleted.', null],
] as const

describe('ownServerText', () => {
  it.each(TEXTS)('«%s» sale con nuestro texto en el idioma elegido', (text, es, en) => {
    inLanguage('es')
    expect(ownServerText(text)).toBe(es)
    expect(ownServerText(` ${text} `)).toBe(es)
    resetNadota()
    inLanguage('en')
    expect(ownServerText(text)).toBe(en)
  })

  // Si el texto cambia en PHP sin cambiar aquí, volvería a salir en inglés.
  it.each(TEXTS.filter(([, , , file]) => file !== null))('el servidor sigue mandando «%s»', (text, _es, _en, file) => {
    const source = readFileSync(resolve(__dirname, '../../../../../src/Http', file!), 'utf8')
    expect(source).toContain(`'${text}'`)
  })

  it.each([
    'El pago ya fue aplicado.',
    'No puedes hacer esto.',
    'Resource not found. Ask for it again.',
    'Action executed successfully. 3 emails sent.',
    'toString',
    '',
    undefined,
    null,
    { message: 'Resource not found.' },
  ])('lo que no es un texto fijo del servidor no se toca: %s', (message) => {
    inLanguage('es')
    expect(ownServerText(message)).toBeNull()
  })
})
