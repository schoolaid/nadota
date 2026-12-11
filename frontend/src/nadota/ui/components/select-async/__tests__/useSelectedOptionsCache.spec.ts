import { describe, it, expect } from 'vitest'
import { ref, nextTick } from 'vue'
import { useSelectedOptionsCache } from '../useSelectedOptionsCache'
import type { SelectAsyncOption } from '../SelectAsync.vue'

function setup(initial: { modelValue?: (string | number)[]; options?: SelectAsyncOption[]; initialOptions?: SelectAsyncOption[] } = {}) {
  const modelValue = ref<(string | number)[]>(initial.modelValue ?? [])
  const options = ref<SelectAsyncOption[]>(initial.options ?? [])
  const initialOptions = ref<SelectAsyncOption[] | undefined>(initial.initialOptions)
  const cache = useSelectedOptionsCache({ modelValue, options, initialOptions })
  return { cache, modelValue, options, initialOptions }
}

describe('useSelectedOptionsCache — etiqueta de lo preseleccionado', () => {
  it('sin catálogo ni semilla, pinta el valor crudo como etiqueta', () => {
    const { cache } = setup({ modelValue: [1] })

    expect(cache.selectedOptions.value).toEqual([{ value: 1, label: '1' }])
  })

  it('resuelve la etiqueta desde initialOptions antes de que cargue el catálogo', () => {
    const { cache } = setup({
      modelValue: [1],
      initialOptions: [{ value: 1, label: 'test 11' }],
    })

    expect(cache.selectedOptions.value.map((o) => o.label)).toEqual(['test 11'])
  })

  it('conserva la etiqueta sembrada aunque el catálogo no devuelva ese valor (descuento vencido)', async () => {
    const { cache, options } = setup({
      modelValue: [2],
      initialOptions: [{ value: 2, label: 'vencido' }],
    })

    options.value = [{ value: 1, label: 'test 11' }]
    await nextTick()

    expect(cache.selectedOptions.value.map((o) => o.label)).toEqual(['vencido'])
  })

  it('toma la etiqueta del catálogo cuando llega y compara valores como texto', async () => {
    const { cache, options } = setup({ modelValue: ['1'] })

    options.value = [{ value: 1, label: 'test 11' }]
    await nextTick()

    expect(cache.selectedOptions.value.map((o) => o.label)).toEqual(['test 11'])
  })

  it('siembra initialOptions también cuando llegan después de montar', async () => {
    const { cache, initialOptions } = setup({ modelValue: [1] })

    initialOptions.value = [{ value: 1, label: 'test 11' }]
    await nextTick()

    expect(cache.selectedOptions.value.map((o) => o.label)).toEqual(['test 11'])
  })
})

describe('useSelectedOptionsCache — API imperativa', () => {
  it('remember() guarda la opción elegida por el usuario y get() la devuelve por valor', () => {
    const { cache } = setup()
    const option: SelectAsyncOption = { value: 3, label: 'Pepsi' }

    cache.remember(option)

    expect(cache.get('3')).toBe(option)
    expect(cache.get(3)).toBe(option)
  })

  it('clear() vacía lo aprendido (cambio de optionsUrl)', () => {
    const { cache } = setup({ modelValue: [1], options: [{ value: 1, label: 'test 11' }] })

    cache.clear()

    expect(cache.selectedOptions.value).toEqual([{ value: 1, label: '1' }])
  })
})
