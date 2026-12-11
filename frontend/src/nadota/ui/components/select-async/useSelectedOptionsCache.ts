import { computed, shallowReactive, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'
import type { SelectAsyncOption } from './SelectAsync.vue'

export interface UseSelectedOptionsCacheOptions {
  /** Valores seleccionados (el `modelValue` del select). */
  modelValue: Ref<(string | number)[] | undefined>
  /** Catálogo que devuelve la query; cada fetch enseña las opciones que todavía no se conocían. */
  options: Ref<SelectAsyncOption[]>
  /**
   * Opciones que el consumidor ya conoce para los valores preseleccionados. Es el equivalente al
   * `selectedLabel`/`initialValueId` de `SelectAsync`: sin esto un valor hidratado se pinta como
   * su id pelado hasta que el catálogo lo devuelva — y si el endpoint ya no lo devuelve (edición
   * con un descuento vencido), para siempre.
   */
  initialOptions?: MaybeRefOrGetter<SelectAsyncOption[] | undefined>
}

/**
 * Memoria de opciones conocidas por valor, para pintar los badges de lo seleccionado aunque las
 * opciones actuales no las incluyan (búsqueda en curso, catálogo sin cargar, valor fuera del
 * listado). Los valores se comparan como texto: el API puede devolver ids numéricos y el consumidor
 * sembrar strings.
 */
export function useSelectedOptionsCache(config: UseSelectedOptionsCacheOptions) {
  const { modelValue, options, initialOptions } = config
  // `shallowReactive`, no `ref`: rastrea has/get/set/clear del Map sin envolver cada opción (ni su
  // `raw`, que es payload del API) en un proxy — `get()` devuelve la misma referencia que se guardó.
  const cache = shallowReactive(new Map<string, SelectAsyncOption>())
  const keyOf = (value: string | number) => String(value)

  // Solo enseña lo que no se sabía: lo que eligió el usuario o llegó antes no se pisa.
  const learn = (list: SelectAsyncOption[] | undefined) => {
    for (const option of list ?? []) {
      const key = keyOf(option.value)
      if (!cache.has(key)) cache.set(key, option)
    }
  }
  watch(options, learn, { immediate: true })
  watch(() => toValue(initialOptions), learn, { immediate: true })

  const selectedOptions = computed<SelectAsyncOption[]>(() =>
    (modelValue.value ?? []).map(
      (value) => cache.get(keyOf(value)) ?? { value, label: String(value) },
    ),
  )

  const get = (value: string | number) => cache.get(keyOf(value))
  const remember = (option: SelectAsyncOption) => {
    cache.set(keyOf(option.value), option)
  }
  const clear = () => cache.clear()

  return { selectedOptions, get, remember, clear }
}
