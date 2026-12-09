import { describe, expect, it } from 'vitest'
import { computed } from 'vue'
import { nadotaI18n, nadotaLocale } from '@/modules/nadota/runtime'
import { configureNadotaForTest } from '@/modules/nadota/runtime/testing'
import { getResourceTitle, recordTitleOrNull, registerResourceTitle } from '../resourceTitles'

// Antes de los describe: el de getResourceTitle suma claves al i18n al recolectarse.
configureNadotaForTest()

describe('recordTitleOrNull', () => {
  it('deja pasar el título propio del registro', () => {
    registerResourceTitle('widget', 'widgetResource.title')
    expect(recordTitleOrNull('widget', 'Widget azul')).toBe('Widget azul')
  })

  it('descarta el título del recurso que nadota manda como título del registro', () => {
    registerResourceTitle('gadget', 'gadgetResource.title')
    expect(recordTitleOrNull('gadget', 'gadgetResource.title')).toBeNull()
  })

  it('sin título no hay título', () => {
    expect(recordTitleOrNull('widget', '')).toBeNull()
    expect(recordTitleOrNull('widget', null)).toBeNull()
  })

  it('si el registro llega antes que la config, se descarta cuando la config llega', () => {
    const title = computed(() => recordTitleOrNull('horario', 'horarioResource.title'))
    expect(title.value).toBe('horarioResource.title')

    registerResourceTitle('horario', 'horarioResource.title')
    expect(title.value).toBeNull()
  })

  it('un título que es clave i18n se muestra traducido, como en el encabezado de la ficha', () => {
    nadotaI18n().global.mergeLocaleMessage(nadotaLocale(), { recordTitleSpec: { status: 'Estado activo' } })
    expect(recordTitleOrNull('widget', 'recordTitleSpec.status')).toBe('Estado activo')
  })

  it('un título con puntos que no es clave queda tal cual', () => {
    expect(recordTitleOrNull('widget', 'Comercial S.A.')).toBe('Comercial S.A.')
  })
})

describe('getResourceTitle', () => {
  // Las claves de nadota viven planas en `nadota-*.json` («orderResource.title»).
  nadotaI18n().global.mergeLocaleMessage(nadotaLocale(), {
    'fooBarResource.title': 'Foo bares',
    'customFooResource.title': 'Foos de la config',
  })

  it('antes de que llegue la config, usa la clave por convención de nadota', () => {
    expect(getResourceTitle('foo-bar')).toBe('Foo bares')
  })

  it('el título de la config manda sobre la convención', () => {
    registerResourceTitle('foo-bar', 'customFooResource.title')
    expect(getResourceTitle('foo-bar')).toBe('Foos de la config')
  })

  it('sin config ni clave por convención no hay título', () => {
    expect(getResourceTitle('no-existe')).toBeNull()
  })
})
