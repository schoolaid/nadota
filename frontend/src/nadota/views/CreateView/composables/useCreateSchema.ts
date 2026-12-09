import { computed, type ComputedRef, type MaybeRefOrGetter, toValue } from 'vue'
import * as z from 'zod'
import type { ZodType, ZodObject, ZodRawShape } from 'zod'
import { toTypedSchema } from '@vee-validate/zod'
import type { FormFieldConfig } from '../../../types/CreateViewConfig'
import { FieldType } from '../../../types/FieldType'
import { nadotaT } from '@/modules/nadota/runtime'
import { isRichTextEmpty } from '../../../fields/richTextEmpty'

/**
 * Verifica si un campo tiene la regla 'nullable'
 */
function hasNullableRule(field: FormFieldConfig): boolean {
  // Verificar en validationRules (formato objeto)
  if (field.validationRules?.some(rule =>
    (typeof rule === 'string' ? rule : rule.type) === 'nullable'
  )) return true

  // Verificar en field.rules (array de strings del API)
  const fieldWithRules = field as unknown as Record<string, unknown>
  const rules = fieldWithRules.rules as string[] | undefined
  if (rules && Array.isArray(rules) && rules.includes('nullable')) return true

  // Verificar en componentProps
  if (field.componentProps?.nullable === true) return true
  const propsRules = field.componentProps?.rules as string[] | undefined
  if (propsRules && Array.isArray(propsRules) && propsRules.includes('nullable')) return true

  return false
}

function isJsonText(value: string): boolean {
  try {
    JSON.parse(value)
    return true
  } catch {
    return false
  }
}

/**
 * Mapeo de tipos de campo a validadores Zod base
 */
function getBaseValidator(field: FormFieldConfig): ZodType {
  switch (field.type) {
    // Text inputs
    case FieldType.TEXT:
    case FieldType.TEXTAREA:
    case FieldType.PASSWORD:
    // Html se edita como texto (textarea): un obligatorio vacío avisa antes de enviar
    case FieldType.HTML:
      return z.string()

    // Un editor vaciado deja `<p></p>`: cuenta como vacío (ver isRichTextEmpty), así un obligatorio avisa
    case FieldType.RICH_TEXT: {
      const visible = (val: unknown) => (typeof val === 'string' && isRichTextEmpty(val) ? '' : val)
      return z.preprocess(visible, field.required ? z.string().trim().min(1) : z.string())
    }

    // Como URL: el mensaje lo pone el error map de la app (`invalid_email`, traducido; antes un
    // 'Email inválido' fijo); obligatorio primero no vacío; opcional acepta '' (input vacío).
    case FieldType.EMAIL:
      return field.required ? z.string().trim().min(1).email() : z.string().email().or(z.literal(''))

    // Sin mensaje propio: lo pone el error map de la app (`invalid_url`, traducido). Obligatorio:
    // primero que no esté vacío, así un vacío dice que falta y no «URL no válida». Opcional: el input
    // vacío vale '' y también se acepta (el backend lo guarda como null).
    case FieldType.URL:
      return field.required ? z.string().trim().min(1).url() : z.string().url().or(z.literal(''))

    // Numeric - usar preprocess para manejar strings vacíos y null correctamente
    case FieldType.NUMBER:
    case FieldType.CURRENCY:
    case FieldType.PERCENTAGE: {
      const isNullable = hasNullableRule(field) || !field.required
      return z.preprocess(
        (val) => {
          // Valores vacíos -> null (si es nullable) o undefined
          if (val === '' || val === null || val === undefined) {
            return isNullable ? null : undefined
          }
          // Convertir a número
          const num = Number(val)
          return isNaN(num) ? (isNullable ? null : undefined) : num
        },
        isNullable ? z.number().nullable() : z.number()
      )
    }

    // Date/Time
    case FieldType.DATE:
    case FieldType.TIME:
    case FieldType.DATETIME:
      return z.string()

    // Boolean - usar coerce para convertir strings/numbers a boolean
    case FieldType.BOOLEAN:
    case FieldType.CHECKBOX: {
      // Si el backend define trueValue/falseValue personalizados (ej. 1/0), NO forzar
      // boolean: la coerción convertiría 1 -> true y el valor dejaría de coincidir con
      // trueValue (rompiendo el estado checked y el payload enviado al backend).
      const cp = field.componentProps as Record<string, unknown> | undefined
      if (cp?.trueValue !== undefined || cp?.falseValue !== undefined) {
        return z.any()
      }
      return z.coerce.boolean()
    }

    // Selection
    // Obligatorio: ni null ni '' (salía el request vacío y volvía 422). false y 0 son opciones válidas.
    case FieldType.SELECT:
    case FieldType.RADIO:
    case FieldType.STATUS:
      return field.required ? z.union([z.string().trim().min(1), z.number(), z.boolean()]) : z.any()

    // Requerido = al menos una opción (el backend con `required` rechaza la lista vacía)
    case FieldType.SELECT_MULTIPLE:
    case FieldType.CHECKBOX_LIST:
      return field.required ? z.array(z.any()).min(1) : z.array(z.any())

    // Relations
    // Obligatoria: ni null ni '' (antes salía el request vacío y el backend respondía 422).
    // Lookup es un id de opción remota, misma forma que belongsTo.
    case FieldType.BELONGS_TO:
    case FieldType.LOOKUP:
      return field.required
        ? z.union([z.string().trim().min(1), z.number()])
        : z.union([z.string(), z.number()]).nullable()

    case FieldType.BELONGS_TO_MANY:
    case FieldType.HAS_MANY:
      return z.array(z.any())

    case FieldType.MORPH_TO:
      return z.any()

    // Files
    case FieldType.FILE:
    case FieldType.IMAGE:
    case FieldType.MULTI_IMAGE:
    case FieldType.SIGNATURE:
      return z.any()

    // Complex
    // Json: el form manda el texto; si no es JSON el backend responde 422 (antes lo guardaba encima
    // del valor anterior). Vacío = null. Un valor que todavía no es texto (objeto) pasa.
    case FieldType.JSON:
      return z.any().refine(
        (value) => typeof value !== 'string' || value.trim() === '' || isJsonText(value),
        () => ({ message: nadotaT('nadota.invalidJsonFormat') })
      )

    case FieldType.ARRAY:
      return z.any()

    // Hidden
    case FieldType.HIDDEN:
      return z.any()

    // Dynamic - el tipo real depende del campo seleccionado
    case FieldType.DYNAMIC:
      return z.any()

    // Custom o desconocido
    default:
      return z.any()
  }
}

/**
 * Aplica modificadores al validador basándose en las reglas del campo
 */
function applyRules(validator: ZodType, field: FormFieldConfig): ZodType {
  let result = validator

  // Un texto obligatorio no puede quedar vacío: `z.string()` acepta "" y el campo pasaba si se
  // escribía y luego se borraba.
  if (field.required && result instanceof z.ZodString) {
    result = result.trim().min(1)
  }

  // Recopilar todas las reglas de diferentes fuentes
  const allRules: string[] = []

  // 1. Desde validationRules (formato objeto)
  if (field.validationRules && Array.isArray(field.validationRules)) {
    for (const rule of field.validationRules) {
      const ruleType = typeof rule === 'string' ? rule : rule.type
      if (ruleType) allRules.push(ruleType)
    }
  }

  // 2. Desde field.rules (array de strings del API)
  const fieldWithRules = field as unknown as Record<string, unknown>
  const rules = fieldWithRules.rules as string[] | undefined
  if (rules && Array.isArray(rules)) {
    allRules.push(...rules)
  }

  // 3. Desde componentProps.rules
  const propsRules = field.componentProps?.rules as string[] | undefined
  if (propsRules && Array.isArray(propsRules)) {
    allRules.push(...propsRules)
  }

  // Si tiene regla nullable
  if (allRules.includes('nullable')) {
    result = result.nullable()
  }

  // Si tiene regla optional o no es requerido
  if (allRules.includes('optional') || !field.required) {
    result = result.optional()
  }

  // Si no es requerido y no tiene nullable explícito, hacer nullable también
  if (!field.required && !allRules.includes('nullable')) {
    result = result.nullable()
  }

  return result
}

/**
 * Genera un schema Zod desde un array de FormFieldConfig
 *
 * @param fields - Configuración de campos
 * @returns Schema Zod para validación
 *
 * @example
 * ```ts
 * const fields: FormFieldConfig[] = [
 *   { key: 'name', type: FieldType.TEXT, required: true },
 *   { key: 'email', type: FieldType.EMAIL, required: true }
 * ]
 *
 * const schema = generateSchemaFromFields(fields)
 * // z.object({ name: z.string(), email: z.string().email() })
 * ```
 */
export function generateSchemaFromFields(
  fields: FormFieldConfig[]
): ZodObject<ZodRawShape> {
  const schemaShape: ZodRawShape = {}

  for (const field of fields) {
    // Saltar campos hidden o sin key
    if (!field.key || field.type === FieldType.HIDDEN) {
      continue
    }

    // Manejo especial para morphTo (requiere dos campos)
    if (field.type === FieldType.MORPH_TO) {
      const relation = field.relation as { typeAttribute?: string; idAttribute?: string } | undefined
      const componentProps = field.componentProps as Record<string, string> | undefined

      const morphTypeAttr = relation?.typeAttribute || componentProps?.morphTypeAttribute || `${field.key}_type`
      const morphIdAttr = relation?.idAttribute || componentProps?.morphIdAttribute || `${field.key}_id`

      schemaShape[morphTypeAttr] = z.union([z.string(), z.number()]).nullable().optional()
      // Obligatorio: el registro (`*_id`), que es lo que valida el backend. Antes no se validaba y
      // salía el request vacío (o con tipo y sin registro) y volvía 422.
      schemaShape[morphIdAttr] = field.required
        ? z.union([z.string().trim().min(1), z.number()])
        : z.union([z.string(), z.number()]).nullable().optional()

      continue
    }

    // Generar validador base y aplicar reglas
    const baseValidator = getBaseValidator(field)
    const validatorWithRules = applyRules(baseValidator, field)

    schemaShape[field.key] = validatorWithRules
  }

  return z.object(schemaShape)
}

/**
 * Composable para generar schema Zod reactivo desde fields
 *
 * @param fields - Ref, ComputedRef o array de FormFieldConfig
 * @returns Schema Zod reactivo y typedSchema para vee-validate
 *
 * @example
 * ```ts
 * const fields = computed(() => config.value.fields)
 * const { schema, typedSchema } = useCreateSchema(fields)
 *
 * // Usar con vee-validate
 * const { handleSubmit } = useForm({
 *   validationSchema: typedSchema.value
 * })
 * ```
 */
export function useCreateSchema(
  fields: MaybeRefOrGetter<FormFieldConfig[]>
): {
  schema: ComputedRef<ZodObject<ZodRawShape>>
  typedSchema: ComputedRef<ReturnType<typeof toTypedSchema>>
} {
  const schema = computed(() => {
    return generateSchemaFromFields(toValue(fields))
  })

  const typedSchema = computed(() => {
    return toTypedSchema(schema.value)
  })

  return {
    schema,
    typedSchema
  }
}
