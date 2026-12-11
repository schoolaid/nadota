import { describe, expect, it } from 'vitest'
import { FieldMode, FieldType } from '@/modules/nadota/types/FieldType'
import { resolveFieldType } from '../resolveFieldType'

const ALL_MODES = [FieldMode.INDEX, FieldMode.SHOW, FieldMode.FORM]

describe('resolveFieldType', () => {
  // Cada `type` que manda hoy el backend (packages/nadota, Enums/FieldType.php) en las tres vistas.
  it.each([
    ['text', FieldType.TEXT],
    ['checkbox', FieldType.CHECKBOX],
    ['belongsTo', FieldType.BELONGS_TO],
    ['hasMany', FieldType.HAS_MANY],
    ['hasOne', FieldType.HAS_ONE],
    ['boolean', FieldType.BOOLEAN],
    ['date', FieldType.DATE],
    ['datetime', FieldType.DATETIME],
    ['number', FieldType.NUMBER],
    ['select', FieldType.SELECT],
    ['textarea', FieldType.TEXTAREA],
    ['hidden', FieldType.HIDDEN],
    ['radio', FieldType.RADIO],
    ['checkbox_list', FieldType.CHECKBOX_LIST],
    ['email', FieldType.EMAIL],
    ['url', FieldType.URL],
    ['password', FieldType.PASSWORD],
    ['belongsToMany', FieldType.BELONGS_TO_MANY],
    ['file', FieldType.FILE],
    ['image', FieldType.IMAGE],
    ['morphTo', FieldType.MORPH_TO],
    ['morphMany', FieldType.MORPH_MANY],
    ['json', FieldType.JSON],
    ['code', FieldType.CODE],
    ['customComponent', FieldType.CUSTOM_COMPONENT],
    ['keyValue', FieldType.KEY_VALUE],
    ['array', FieldType.ARRAY],
    ['html', FieldType.HTML],
    ['time', FieldType.TIME],
    ['color', FieldType.COLOR],
    ['dynamic', FieldType.DYNAMIC],
    ['signature', FieldType.SIGNATURE],
    ['richText', FieldType.RICH_TEXT],
    ['status', FieldType.STATUS],
    ['currency', FieldType.CURRENCY],
  ])('type %s → %s en index, show y form', (type, expected) => {
    for (const mode of ALL_MODES) {
      expect(resolveFieldType({ type }, mode)).toBe(expected)
    }
  })

  it('acepta las grafías kebab y camel del enum del front', () => {
    expect(resolveFieldType({ type: 'key-value' }, FieldMode.SHOW)).toBe(FieldType.KEY_VALUE)
    expect(resolveFieldType({ type: 'checkboxList' }, FieldMode.SHOW)).toBe(FieldType.CHECKBOX_LIST)
    expect(resolveFieldType({ type: 'checkbox-list' }, FieldMode.FORM)).toBe(FieldType.CHECKBOX_LIST)
    expect(resolveFieldType({ type: 'rich-text' }, FieldMode.INDEX)).toBe(FieldType.RICH_TEXT)
  })

  it('cae a TEXT con un type desconocido o vacío', () => {
    expect(resolveFieldType({ type: 'raro' }, FieldMode.SHOW)).toBe(FieldType.TEXT)
    expect(resolveFieldType({}, FieldMode.FORM)).toBe(FieldType.TEXT)
  })

  it('los tipos de nadota 2.0 que volvieron: lookup, multiImage y percentage', () => {
    expect(resolveFieldType({ type: 'lookup', component: 'FieldLookup' }, FieldMode.FORM)).toBe(FieldType.LOOKUP)
    expect(resolveFieldType({ type: 'multiImage', component: 'FieldMultiImage' }, FieldMode.SHOW)).toBe(FieldType.MULTI_IMAGE)
    expect(resolveFieldType({ type: 'percentage', component: 'FieldPercentage' }, FieldMode.INDEX)).toBe(FieldType.PERCENTAGE)
    expect(resolveFieldType({ component: 'FieldPercentage' }, FieldMode.FORM)).toBe(FieldType.PERCENTAGE)
  })

  it('sin type reconocible, usa el nombre del component', () => {
    expect(resolveFieldType({ component: 'FieldDateTime' }, FieldMode.INDEX)).toBe(FieldType.DATETIME)
    expect(resolveFieldType({ type: 'raro', component: 'FieldKeyValue' }, FieldMode.SHOW)).toBe(FieldType.KEY_VALUE)
  })

  it('el component manda sobre el type (Exists llega como boolean)', () => {
    for (const mode of ALL_MODES) {
      expect(resolveFieldType({ type: 'boolean', component: 'FieldExists' }, mode)).toBe(FieldType.EXISTS)
    }
  })

  it('usa componentes extra registrados por la app', () => {
    const components = { FieldRegistrationData: FieldType.CUSTOM_COMPONENT }
    expect(
      resolveFieldType({ type: 'json', component: 'FieldRegistrationData' }, FieldMode.SHOW, { components }),
    ).toBe(FieldType.CUSTOM_COMPONENT)
  })

  it('en show el relationType distingue las relaciones que llegan con type genérico', () => {
    expect(
      resolveFieldType({ type: 'belongsToMany', relationType: 'morphToMany' }, FieldMode.SHOW),
    ).toBe(FieldType.MORPH_TO_MANY)
    expect(
      resolveFieldType({ type: 'hasMany', props: { relationType: 'hasManyThrough' } }, FieldMode.SHOW),
    ).toBe(FieldType.HAS_MANY_THROUGH)
  })

  it('en form e index ignora el relationType', () => {
    for (const mode of [FieldMode.FORM, FieldMode.INDEX]) {
      expect(
        resolveFieldType({ type: 'belongsToMany', relationType: 'morphToMany' }, mode),
      ).toBe(FieldType.BELONGS_TO_MANY)
    }
  })

  it('Select ->multiple() (props.multiple) es SELECT_MULTIPLE en las tres vistas (Select-3)', () => {
    const field = { type: 'select', component: 'FieldSelect', props: { multiple: true } }
    for (const mode of ALL_MODES) expect(resolveFieldType(field, mode)).toBe(FieldType.SELECT_MULTIPLE)
    expect(resolveFieldType({ ...field, props: { multiple: false } }, FieldMode.FORM)).toBe(FieldType.SELECT)
  })

  it('Image llega como file con props.isImage: en form es IMAGE, en show e index sigue FILE', () => {
    const field = { type: 'file', component: 'FieldFile', props: { isImage: true } }
    expect(resolveFieldType(field, FieldMode.FORM)).toBe(FieldType.IMAGE)
    expect(resolveFieldType(field, FieldMode.SHOW)).toBe(FieldType.FILE)
    expect(resolveFieldType(field, FieldMode.INDEX)).toBe(FieldType.FILE)
    expect(resolveFieldType({ type: 'file', component: 'FieldFile' }, FieldMode.FORM)).toBe(FieldType.FILE)
  })

  it('un field custom es CUSTOM en form, CUSTOM_COMPONENT en show y su type en index', () => {
    const field = { type: 'json', props: { isCustomField: true } }
    expect(resolveFieldType(field, FieldMode.FORM)).toBe(FieldType.CUSTOM)
    expect(resolveFieldType(field, FieldMode.SHOW)).toBe(FieldType.CUSTOM_COMPONENT)
    expect(resolveFieldType(field, FieldMode.INDEX)).toBe(FieldType.JSON)
  })
})
