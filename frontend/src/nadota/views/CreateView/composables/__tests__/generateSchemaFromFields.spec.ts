import { beforeAll, describe, expect, it } from 'vitest'
import { FieldType } from '@/modules/nadota/types/FieldType'
import type { FormFieldConfig } from '@/modules/nadota/types/CreateViewConfig'
import { generateSchemaFromFields } from '../useCreateSchema'
import { configureNadotaForTest } from '@/modules/nadota/runtime/testing'

const field = (overrides: Partial<FormFieldConfig>) =>
  ({ id: 'name', key: 'name', label: 'Nombre', type: FieldType.TEXT, ...overrides }) as FormFieldConfig

describe('generateSchemaFromFields', () => {
  beforeAll(() => configureNadotaForTest())

  it('un texto obligatorio no acepta vacío ni solo espacios', () => {
    const schema = generateSchemaFromFields([field({ required: true })])
    expect(schema.safeParse({ name: '' }).success).toBe(false)
    expect(schema.safeParse({ name: '   ' }).success).toBe(false)
    expect(schema.safeParse({ name: 'Ana' }).success).toBe(true)
  })

  it('un texto opcional sí acepta vacío y null', () => {
    const schema = generateSchemaFromFields([field({ required: false })])
    expect(schema.safeParse({ name: '' }).success).toBe(true)
    expect(schema.safeParse({ name: null }).success).toBe(true)
  })

  // Select-3: una lista obligatoria (Select ->multiple(), CheckboxList) pide al menos una opción
  it.each([FieldType.SELECT_MULTIPLE, FieldType.CHECKBOX_LIST])('%s obligatorio no acepta la lista vacía', (type) => {
    const required = generateSchemaFromFields([field({ key: 'tags', type, required: true })])
    expect(required.safeParse({ tags: [] }).success).toBe(false)
    expect(required.safeParse({ tags: ['a'] }).success).toBe(true)
    const optional = generateSchemaFromFields([field({ key: 'tags', type })])
    expect(optional.safeParse({ tags: [] }).success).toBe(true)
  })

  // Antes la relación obligatoria aceptaba null: el request salía vacío y el backend devolvía 422.
  it('una relación obligatoria no acepta vacío', () => {
    const schema = generateSchemaFromFields([field({ key: 'bank_id', type: FieldType.BELONGS_TO, required: true })])
    expect(schema.safeParse({ bank_id: null }).success).toBe(false)
    expect(schema.safeParse({ bank_id: '' }).success).toBe(false)
    expect(schema.safeParse({}).success).toBe(false)
    expect(schema.safeParse({ bank_id: 2 }).success).toBe(true)
    expect(schema.safeParse({ bank_id: '2' }).success).toBe(true)
  })

  // Igual que la relación: un select obligatorio vacío salía y volvía 422 («currency code es requerido»)
  it('un select obligatorio no acepta vacío, pero sí false y 0 como opción', () => {
    const schema = generateSchemaFromFields([field({ key: 'currency_code', type: FieldType.SELECT, required: true })])
    expect(schema.safeParse({ currency_code: null }).success).toBe(false)
    expect(schema.safeParse({ currency_code: '' }).success).toBe(false)
    expect(schema.safeParse({ currency_code: 'GTQ' }).success).toBe(true)
    expect(schema.safeParse({ currency_code: 0 }).success).toBe(true)
    expect(schema.safeParse({ currency_code: false }).success).toBe(true)
  })

  // Status caía en `z.any()`: un estado obligatorio vacío salía (evento: «status es requerido»).
  it('un status obligatorio no acepta vacío, pero sí 0 como valor', () => {
    const schema = generateSchemaFromFields([field({ key: 'status', type: FieldType.STATUS, required: true })])
    expect(schema.safeParse({ status: null }).success).toBe(false)
    expect(schema.safeParse({ status: '' }).success).toBe(false)
    expect(schema.safeParse({ status: 'draft' }).success).toBe(true)
    expect(schema.safeParse({ status: 0 }).success).toBe(true)
  })

  it('un select opcional acepta null', () => {
    const schema = generateSchemaFromFields([field({ key: 'gender', type: FieldType.SELECT, required: false })])
    expect(schema.safeParse({ gender: null }).success).toBe(true)
  })

  // MorphTo: lo que se exige es el registro (`*_id`), que es lo que valida el backend. Antes salía
  // vacío, o con tipo y sin registro, y volvía 422 sin que el error apareciera en el campo.
  const morph = (required: boolean) =>
    field({
      key: 'categoryable_id',
      type: FieldType.MORPH_TO,
      required,
      relation: { typeAttribute: 'categoryable_type', idAttribute: 'categoryable_id' } as FormFieldConfig['relation'],
    })

  it('un morphTo obligatorio exige el registro, no solo el tipo', () => {
    const schema = generateSchemaFromFields([morph(true)])
    expect(schema.safeParse({ categoryable_type: null, categoryable_id: null }).success).toBe(false)
    expect(schema.safeParse({ categoryable_type: 'item-category', categoryable_id: null }).success).toBe(false)
    expect(schema.safeParse({ categoryable_type: 'item-category', categoryable_id: '' }).success).toBe(false)
    expect(schema.safeParse({ categoryable_type: 'item-category', categoryable_id: 1 }).success).toBe(true)
  })

  it('un morphTo opcional acepta vacío', () => {
    const schema = generateSchemaFromFields([morph(false)])
    expect(schema.safeParse({ categoryable_type: null, categoryable_id: null }).success).toBe(true)
    expect(schema.safeParse({}).success).toBe(true)
  })

  // Hidden: en marketaid sirven para que el show cargue columnas (created_at, reference_type…), y el
  // backend los llena si su llave llega. No salen en el envío porque no están en el schema y zod
  // descarta las llaves desconocidas: si esto cambia, editar pisaría created_at/updated_at.
  it('un hidden no sale en el envío aunque tenga valor inicial', () => {
    const schema = generateSchemaFromFields([field({}), field({ key: 'created_at', type: FieldType.HIDDEN })])
    const parsed = schema.parse({ name: 'Ana', created_at: '2026-05-22T06:04:57.000000Z' })
    expect(parsed).toEqual({ name: 'Ana' })
  })

  it('una relación opcional acepta null', () => {
    const schema = generateSchemaFromFields([field({ key: 'user_id', type: FieldType.BELONGS_TO, required: false })])
    expect(schema.safeParse({ user_id: null }).success).toBe(true)
    expect(schema.safeParse({}).success).toBe(true)
  })

  // Json: antes cualquier texto salía y el backend lo guardaba encima del valor anterior
  it('un json no deja salir texto que no es JSON; vacío y null sí', () => {
    const schema = generateSchemaFromFields([field({ key: 'settings', type: FieldType.JSON, required: false })])
    expect(schema.safeParse({ settings: '{"allow_http": tru' }).success).toBe(false)
    expect(schema.safeParse({ settings: 'hola' }).success).toBe(false)
    expect(schema.safeParse({ settings: '{"allow_http": true}' }).success).toBe(true)
    expect(schema.safeParse({ settings: '[1, 2]' }).success).toBe(true)
    expect(schema.safeParse({ settings: '"hola"' }).success).toBe(true)
    expect(schema.safeParse({ settings: '' }).success).toBe(true)
    expect(schema.safeParse({ settings: null }).success).toBe(true)
    // Antes de montar el campo el valor inicial es el objeto del backend
    expect(schema.safeParse({ settings: { a: 1 } }).success).toBe(true)
  })

  // URL obligatorio: vacío avisa que falta (no «URL no válida»); el mensaje lo pone el error map de la
  // app (antes un 'URL inválida' fijo lo pisaba y salía en español también en inglés)
  it('un url obligatorio: vacío dice que falta, texto que no es URL dice URL no válida', () => {
    const schema = generateSchemaFromFields([field({ key: 'url', type: FieldType.URL, required: true })])
    const empty = schema.safeParse({ url: '' })
    expect(empty.success).toBe(false)
    expect(empty.error?.issues[0]?.code).toBe('too_small')
    const text = schema.safeParse({ url: 'abc' })
    expect(text.error?.issues.map((i) => i.message)).not.toContain('URL inválida')
    expect(text.error?.issues[0]?.validation).toBe('url')
    expect(schema.safeParse({ url: 'https://example.com/hook' }).success).toBe(true)
  })

  // Antes un URL opcional vacío ('' es el valor del input) fallaba con «URL inválida» y no dejaba guardar
  it('un url opcional acepta vacío y null, pero no texto que no es URL', () => {
    const schema = generateSchemaFromFields([field({ key: 'url', type: FieldType.URL, required: false })])
    expect(schema.safeParse({ url: '' }).success).toBe(true)
    expect(schema.safeParse({ url: null }).success).toBe(true)
    expect(schema.safeParse({ url: 'abc' }).success).toBe(false)
    expect(schema.safeParse({ url: 'https://example.com' }).success).toBe(true)
  })

  // Un editor vaciado deja `<p></p>`: antes pasaba por obligatorio (correo sin cuerpo)
  it('un rich text obligatorio no acepta un editor vaciado; opcional sí', () => {
    const required = generateSchemaFromFields([field({ key: 'text', type: FieldType.RICH_TEXT, required: true })])
    expect(required.safeParse({ text: '<p></p>' }).success).toBe(false)
    expect(required.safeParse({ text: '<p>   </p><p></p>' }).success).toBe(false)
    expect(required.safeParse({ text: '<p>Hola</p>' }).success).toBe(true)
    expect(required.safeParse({ text: '<p><img src="https://x/a.png"></p>' }).success).toBe(true)

    const optional = generateSchemaFromFields([field({ key: 'text', type: FieldType.RICH_TEXT, required: false })])
    expect(optional.safeParse({ text: '<p></p>' }).success).toBe(true)
    expect(optional.safeParse({ text: null }).success).toBe(true)
  })

  // Html caía en z.any(): un obligatorio vacío salía y volvía el 422 del backend
  it('un html obligatorio no acepta vacío', () => {
    const schema = generateSchemaFromFields([field({ key: 'content', type: FieldType.HTML, required: true })])
    expect(schema.safeParse({ content: '' }).success).toBe(false)
    expect(schema.safeParse({ content: '  ' }).success).toBe(false)
    expect(schema.safeParse({ content: '<p>Hola</p>' }).success).toBe(true)
  })

  it('un email obligatorio: vacío dice que falta; opcional acepta vacío; sin mensaje fijo', () => {
    const required = generateSchemaFromFields([field({ key: 'email', type: FieldType.EMAIL, required: true })])
    expect(required.safeParse({ email: '' }).error?.issues[0]?.code).toBe('too_small')
    const bad = required.safeParse({ email: 'ana@' })
    expect(bad.error?.issues.map((i) => i.message)).not.toContain('Email inválido')
    expect(required.safeParse({ email: 'ana@example.com' }).success).toBe(true)

    const optional = generateSchemaFromFields([field({ key: 'email', type: FieldType.EMAIL, required: false })])
    expect(optional.safeParse({ email: '' }).success).toBe(true)
    expect(optional.safeParse({ email: null }).success).toBe(true)
    expect(optional.safeParse({ email: 'ana@' }).success).toBe(false)
  })
})
