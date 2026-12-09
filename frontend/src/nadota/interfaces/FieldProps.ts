import type { FieldConfig } from '../types/FieldConfig'

/**
 * Props base para todos los componentes de field en modo INDEX
 *
 * @template TItem - Tipo del item que contiene los datos
 *
 * @example
 * ```ts
 * // En un componente de field
 * interface Student { id: number; name: string; email: string }
 *
 * const props = defineProps<BaseFieldProps<Student>>()
 * // Ahora props.item está tipado como Student
 * ```
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface BaseFieldProps<TItem = any> {
  /**
   * Configuración del field
   */
  field: FieldConfig

  /**
   * Item completo del cual extraer el valor
   * Cada componente decide cómo extraer su valor del item
   */
  item: TItem
}

/**
 * Props para FieldCurrency
 *
 * @template TItem - Tipo del item que contiene los datos
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface CurrencyFieldProps<TItem = any> extends BaseFieldProps<TItem> {
  /**
   * Símbolo de moneda
   * @default '$'
   */
  currency?: string
}

/**
 * Props para componentes de field en modo FORM
 *
 * @template TItem - Tipo del item que contiene los datos
 * @template TValue - Tipo del valor del campo
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface FormFieldProps<TItem = any, TValue = any> extends BaseFieldProps<TItem> {
  /**
   * Valor del campo (v-model)
   */
  modelValue?: TValue
}

/**
 * Emits para componentes de field en modo FORM
 *
 * @template TValue - Tipo del valor que se emite
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface FormFieldEmits<TValue = any> {
  /**
   * Evento para actualizar el valor (v-model)
   */
  (e: 'update:modelValue', value: TValue): void

  /**
   * Evento cuando el campo pierde el foco
   */
  (e: 'blur'): void

  /**
   * Evento cuando el campo recibe el foco
   */
  (e: 'focus'): void
}
