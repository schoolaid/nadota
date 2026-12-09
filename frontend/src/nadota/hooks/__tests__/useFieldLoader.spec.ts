import { describe, it, expect } from 'vitest'
import { createSSRApp, h, type Component } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createI18n } from 'vue-i18n'
import es from '@/modules/nadota/locales/es/nadota-utils.json'
import { FieldLoadFailed, FieldLoading, FieldNotFound, useFieldLoader } from '../useFieldLoader'
import type { FieldType } from '@/modules/nadota/types/FieldType'

/**
 * El build de producción usa el runtime de Vue sin compilador: un componente con `template:` string
 * no pinta nada. Así quedó el formulario de un horario tras un deploy — las etiquetas sin un solo
 * input — porque los fallbacks de useFieldLoader estaban escritos así. (En los tests `vue` sí trae
 * el compilador, por eso además de renderizar se exige que no declaren `template`.)
 */

async function render(component: Component, props: Record<string, unknown> = {}) {
  const app = createSSRApp({ render: () => h(component, props) })
  app.use(createI18n({ legacy: false, locale: 'es', messages: { es } }))
  return renderToString(app)
}

describe('useFieldLoader: componentes de respaldo', () => {
  it.each([
    ['FieldNotFound', FieldNotFound],
    ['FieldLoadFailed', FieldLoadFailed],
    ['FieldLoading', FieldLoading],
  ])('%s no depende del compilador de templates', (_, component) => {
    expect(component).not.toHaveProperty('template')
  })

  it('un campo que no cargó lo dice y pide recargar, en vez de quedar en blanco', async () => {
    const html = await render(FieldLoadFailed)

    expect(html).toContain(es.nadota.fieldFailedToLoad)
  })

  it('un tipo de campo desconocido muestra el tipo', async () => {
    const { loadField } = useFieldLoader()

    const component = loadField('no-existe' as FieldType)

    expect(component).toBe(FieldNotFound)
    expect(await render(component, { field: { type: 'no-existe' } })).toContain('no-existe')
  })
})

describe('useFieldLoader: identidad del componente', () => {
  /**
   * Los diálogos de acciones pintan `:is="loadField(type)"` en cada render. Si loadField devuelve el
   * wrapper async y, ya resuelto, el componente real, Vue los ve como dos componentes: desmonta el
   * campo tras la primera tecla y se pierde el foco (issues/dialogo-de-acciones-foco-y-botones.md).
   */
  it('devuelve el mismo objeto para un tipo antes y después de cargar', async () => {
    const { loadField, clearCache } = useFieldLoader({ defaultMode: 'form' as never })
    clearCache()

    const first = loadField('text' as FieldType)
    // Resolver el wrapper (lo que hace Vue al montarlo)
    await (first as { __asyncLoader?: () => Promise<unknown> }).__asyncLoader?.()
    const second = loadField('text' as FieldType)

    expect(second).toBe(first)
  })
})
