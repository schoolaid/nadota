import { describe, expect, it } from 'vitest'
import type { Resource } from '../../interfaces/Resource'
import type { ResourceField } from '../../interfaces/ResourceField'
import { resourceToCreateConfig } from '../resourceToCreateConfig'

/** Campo mínimo como lo manda el API de nadota en el alta: sin `value`, con `default`. */
function apiField(attribute: string, type: string, extra: Record<string, unknown> = {}): ResourceField {
  return {
    attribute,
    key: attribute,
    label: attribute,
    type,
    showOnCreation: true,
    showOnUpdate: true,
    ...extra,
  } as unknown as ResourceField
}

function resourceWith(fields: ResourceField[]): Resource {
  return { key: 'item', attributes: fields } as unknown as Resource
}

const valueOf = (config: ReturnType<typeof resourceToCreateConfig>, key: string) =>
  config.fields.find((f) => f.key === key)?.value

describe('resourceToCreateConfig', () => {
  it('en el alta arranca cada campo con el default que declara el backend', () => {
    const config = resourceToCreateConfig(
      resourceWith([
        apiField('is_active', 'checkbox', { default: true }),
        apiField('stock', 'number', { default: 0 }),
        apiField('name', 'text', { default: null }),
      ]),
    )

    expect(valueOf(config, 'is_active')).toBe(true)
    expect(valueOf(config, 'stock')).toBe(0)
    expect(valueOf(config, 'name')).toBeNull()
  })

  it('en la edición no pisa con el default lo que ya tiene el registro', () => {
    const config = resourceToCreateConfig(
      resourceWith([apiField('is_active', 'checkbox', { default: true, value: false })]),
      { mode: 'update' },
    )

    expect(valueOf(config, 'is_active')).toBe(false)
  })

  it('en la edición no rellena con el default un campo vacío', () => {
    const config = resourceToCreateConfig(
      resourceWith([apiField('cost', 'number', { default: 0, value: null })]),
      { mode: 'update' },
    )

    expect(valueOf(config, 'cost')).toBeNull()
  })

  // Lookup (scopedBy): nunca se guarda; en la edición el backend lo siembra con `default` para que
  // el campo acotado arranque con sus opciones.
  it('en la edición un Lookup arranca con el default que siembra el backend', () => {
    const config = resourceToCreateConfig(
      resourceWith([apiField('category', 'lookup', { component: 'FieldLookup', default: 7, value: null })]),
      { mode: 'update' },
    )

    expect(config.fields.find((f) => f.key === 'category')?.type).toBe('lookup')
    expect(valueOf(config, 'category')).toBe(7)
  })

  // Un Input sobre una columna numérica llega con número (banco: `number: 42`); el schema del
  // form valida texto y rechazaba la edición entera con «Valor no válido».
  it('pasa a texto el valor numérico de un campo de texto', () => {
    const config = resourceToCreateConfig(
      resourceWith([
        apiField('number', 'text', { value: 42 }),
        apiField('notes', 'textarea', { value: 0 }),
        apiField('stock', 'number', { value: 42 }),
      ]),
      { mode: 'update' },
    )

    expect(valueOf(config, 'number')).toBe('42')
    expect(valueOf(config, 'notes')).toBe('0')
    expect(valueOf(config, 'stock')).toBe(42)
  })

  // Status `->withStatus()` y Select `->withLabel()` devuelven {value, label, …}; el form lo mandaba
  // entero (status[value], status[color]…) y el backend respondía 422 en toda edición del evento.
  it('desenvuelve {value, …} de status y select al valor', () => {
    const config = resourceToCreateConfig(
      resourceWith([
        apiField('status', 'status', { value: { value: 'active', color: 'green', label: 'x' } }),
        apiField('kind', 'select', { value: { value: 2, label: 'Dos' } }),
        apiField('tags', 'select', { value: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] }),
        apiField('plain', 'select', { value: 'x' }),
      ]),
      { mode: 'update' },
    )

    expect(valueOf(config, 'status')).toBe('active')
    expect(valueOf(config, 'kind')).toBe(2)
    expect(valueOf(config, 'tags')).toEqual(['a', 'b'])
    expect(valueOf(config, 'plain')).toBe('x')
  })

  // Select-3: `->multiple()` manda `type: 'select'` + `props.multiple`; el form necesita la lista
  it('un Select ->multiple() va al form de varias opciones con la lista de valores', () => {
    const config = resourceToCreateConfig(
      resourceWith([
        apiField('muscles', 'select', {
          props: { multiple: true, options: [{ value: 'arms', label: 'Brazos' }] },
          value: [{ value: 'arms', label: 'Brazos' }],
        }),
      ]),
      { mode: 'update' },
    )

    const field = config.fields.find((f) => f.key === 'muscles')
    expect(field?.type).toBe('selectMultiple')
    expect(field?.value).toEqual(['arms'])
  })

  // `max:N` del backend limita caracteres en texto (en number es el valor máximo: no se toca).
  it('lleva max:N de un campo de texto a componentProps.maxLength', () => {
    const config = resourceToCreateConfig(
      resourceWith([
        apiField('name', 'text', { rules: ['required', 'string', 'max:120', {}] }),
        apiField('bic', 'text', { rules: [] }),
        apiField('stock', 'number', { rules: ['max:10'] }),
      ]),
    )
    const props = (key: string) => config.fields.find((f) => f.key === key)?.componentProps

    expect(props('name')?.maxLength).toBe(120)
    expect(props('bic')?.maxLength).toBeUndefined()
    expect(props('stock')?.maxLength).toBeUndefined()
  })

  // El backend descarta al guardar los fields `->readonly()`; el form tiene que mostrarlos así.
  it('respeta readonly del backend', () => {
    const config = resourceToCreateConfig(
      resourceWith([
        apiField('code', 'text', { value: 'A1', readonly: true }),
        apiField('name', 'text', { value: 'x', readonly: false }),
      ]),
      { mode: 'update' },
    )

    expect(config.fields.find((f) => f.key === 'code')?.readonly).toBe(true)
    expect(config.fields.find((f) => f.key === 'name')?.readonly).toBe(false)
  })
})
