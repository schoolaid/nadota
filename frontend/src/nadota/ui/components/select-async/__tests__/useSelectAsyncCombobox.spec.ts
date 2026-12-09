import { describe, it, expect, vi } from 'vitest'
import { ref, nextTick } from 'vue'
import { useSelectAsyncCombobox } from '../useSelectAsyncCombobox'
import type { SelectAsyncOption } from '../SelectAsync.vue'

function setup(initialOptions: SelectAsyncOption[] = []) {
  const displayText = ref('Coca-Cola 600ml')
  const options = ref<SelectAsyncOption[]>(initialOptions)
  const selectedValue = ref<string | number | null>(null)
  const open = ref(false)
  const onSearch = vi.fn()
  const onResetSearch = vi.fn()
  const onSelect = vi.fn()

  const combobox = useSelectAsyncCombobox({
    open,
    displayText,
    options,
    selectedValue,
    onSearch,
    onResetSearch,
    onSelect,
  })

  return { combobox, displayText, options, selectedValue, open, onSearch, onResetSearch, onSelect }
}

const OPTIONS: SelectAsyncOption[] = [
  { value: 1, label: 'Coca-Cola 600ml' },
  { value: 2, label: 'Coca-Cola 2L' },
  { value: 3, label: 'Pepsi 600ml' },
]

function key(name: string) {
  return { key: name, preventDefault: vi.fn() }
}

describe('useSelectAsyncCombobox — texto del input', () => {
  it('arranca mostrando la etiqueta seleccionada', () => {
    const { combobox } = setup()
    expect(combobox.inputText.value).toBe('Coca-Cola 600ml')
  })

  it('sigue a displayText mientras el usuario no está buscando', async () => {
    const { combobox, displayText } = setup()
    displayText.value = 'Pepsi 600ml'
    await nextTick()
    expect(combobox.inputText.value).toBe('Pepsi 600ml')
  })

  it('NO pisa lo que el usuario escribe cuando está buscando', async () => {
    const { combobox, displayText } = setup()
    combobox.handleInput('pep')
    displayText.value = 'Otra cosa'
    await nextTick()
    expect(combobox.inputText.value).toBe('pep')
  })
})

describe('useSelectAsyncCombobox — apertura', () => {
  it('el click abre el panel', () => {
    const { combobox, open } = setup(OPTIONS)
    combobox.handleClick()
    expect(open.value).toBe(true)
  })

  it('al abrir, resalta la opción ya seleccionada', () => {
    const { combobox, selectedValue } = setup(OPTIONS)
    selectedValue.value = 2
    combobox.handleClick()
    expect(combobox.highlightedIndex.value).toBe(1)
  })

  it('al abrir sin selección previa no resalta nada (Enter inmediato no elige)', () => {
    const { combobox } = setup(OPTIONS)
    combobox.handleClick()
    expect(combobox.highlightedIndex.value).toBe(-1)
  })

  it('escribir abre el panel, marca isSearching y dispara la búsqueda', () => {
    const { combobox, open, onSearch } = setup(OPTIONS)
    combobox.handleInput('pep')
    expect(open.value).toBe(true)
    expect(combobox.isSearching.value).toBe(true)
    expect(onSearch).toHaveBeenCalledWith('pep')
    expect(combobox.highlightedIndex.value).toBe(-1)
  })
})

describe('useSelectAsyncCombobox — teclado', () => {
  it('flecha abajo con el panel cerrado lo abre', () => {
    const { combobox, open } = setup(OPTIONS)
    combobox.handleKeydown(key('ArrowDown'))
    expect(open.value).toBe(true)
  })

  it('flecha abajo mueve el resaltado', () => {
    const { combobox } = setup(OPTIONS)
    combobox.handleClick()
    combobox.handleKeydown(key('ArrowDown'))
    expect(combobox.highlightedIndex.value).toBe(0)
    combobox.handleKeydown(key('ArrowDown'))
    expect(combobox.highlightedIndex.value).toBe(1)
  })

  it('flecha abajo en la última opción vuelve a la primera (wrap-around)', () => {
    const { combobox } = setup(OPTIONS)
    combobox.handleClick()
    combobox.handleKeydown(key('ArrowDown'))
    combobox.handleKeydown(key('ArrowDown'))
    combobox.handleKeydown(key('ArrowDown'))
    expect(combobox.highlightedIndex.value).toBe(2)
    combobox.handleKeydown(key('ArrowDown'))
    expect(combobox.highlightedIndex.value).toBe(0)
  })

  it('flecha arriba sin resaltado salta a la última opción', () => {
    const { combobox } = setup(OPTIONS)
    combobox.handleClick()
    combobox.handleKeydown(key('ArrowUp'))
    expect(combobox.highlightedIndex.value).toBe(2)
  })

  it('Enter con resaltado selecciona, cierra y muestra la etiqueta', () => {
    const { combobox, open, onSelect } = setup(OPTIONS)
    combobox.handleClick()
    combobox.handleKeydown(key('ArrowDown'))
    combobox.handleKeydown(key('ArrowDown'))
    combobox.handleKeydown(key('Enter'))
    expect(onSelect).toHaveBeenCalledWith(2)
    expect(open.value).toBe(false)
    expect(combobox.inputText.value).toBe('Coca-Cola 2L')
    expect(combobox.isSearching.value).toBe(false)
  })

  it('Enter sin resaltado sólo cierra, no selecciona', () => {
    const { combobox, open, onSelect } = setup(OPTIONS)
    combobox.handleClick()
    const ev = key('Enter')
    combobox.handleKeydown(ev)
    expect(onSelect).not.toHaveBeenCalled()
    expect(open.value).toBe(false)
    expect(ev.preventDefault).toHaveBeenCalled()
  })

  it('Enter con el panel cerrado NO intercepta el evento (el form submitea)', () => {
    const { combobox, open } = setup(OPTIONS)
    expect(open.value).toBe(false)
    const ev = key('Enter')
    combobox.handleKeydown(ev)
    expect(ev.preventDefault).not.toHaveBeenCalled()
  })

  it('Escape cierra, restaura la etiqueta y limpia la búsqueda', () => {
    const { combobox, open, onResetSearch } = setup(OPTIONS)
    combobox.handleInput('pep')
    combobox.handleKeydown(key('Escape'))
    expect(open.value).toBe(false)
    expect(combobox.inputText.value).toBe('Coca-Cola 600ml')
    expect(combobox.isSearching.value).toBe(false)
    expect(onResetSearch).toHaveBeenCalled()
  })

  it('Tab cierra y restaura sin bloquear el evento', () => {
    const { combobox, open } = setup(OPTIONS)
    combobox.handleInput('pep')
    const ev = key('Tab')
    combobox.handleKeydown(ev)
    expect(open.value).toBe(false)
    expect(combobox.inputText.value).toBe('Coca-Cola 600ml')
    expect(ev.preventDefault).not.toHaveBeenCalled()
  })
})

describe('useSelectAsyncCombobox — lista ya filtrada (allowedValues)', () => {
  // `SelectAsync` le pasa a este composable `visibleOptions` (el catálogo ya recortado por
  // `filterAllowedOptions`), no el catálogo crudo — así es como se resuelve el punto que nos
  // preocupaba: si el componente le pasara el catálogo SIN filtrar, las flechas podrían
  // resaltar y el Enter podría elegir una opción excluida, que no está pintada en el `v-for`
  // (que sí itera sobre `visibleOptions`). No se puede montar `SelectAsync.vue` (no hay
  // `@vue/test-utils` ni jsdom/happy-dom en este repo), así que esto prueba el composable
  // exactamente como lo usa el componente: con la lista YA filtrada.
  const FULL_CATALOG: SelectAsyncOption[] = [
    { value: 'students', label: 'Estudiantes' },
    { value: 'families', label: 'Familias' },
    { value: 'staff', label: 'Personal' },
    { value: 'teachers', label: 'Maestros' },
    { value: 'visitors', label: 'Visitantes' },
  ]
  // Simula `filterAllowedOptions(FULL_CATALOG, ['students', 'staff'])`.
  const FILTERED: SelectAsyncOption[] = [
    { value: 'students', label: 'Estudiantes' },
    { value: 'staff', label: 'Personal' },
  ]
  const excludedValues = FULL_CATALOG.filter(
    (opt) => !FILTERED.some((f) => f.value === opt.value),
  ).map((opt) => opt.value)

  it('el wrap-around de las flechas queda acotado al tamaño de la lista filtrada, no al del catálogo completo', () => {
    const { combobox } = setup(FILTERED)
    combobox.handleClick()
    combobox.handleKeydown(key('ArrowDown'))
    expect(combobox.highlightedIndex.value).toBe(0) // 'students'
    combobox.handleKeydown(key('ArrowDown'))
    expect(combobox.highlightedIndex.value).toBe(1) // 'staff'
    // Con el catálogo completo (5 opciones) esta 3ª flecha seguiría en el índice 2
    // ('staff' del catálogo sin filtrar); acotado a 2 opciones, vuelve a la primera.
    combobox.handleKeydown(key('ArrowDown'))
    expect(combobox.highlightedIndex.value).toBe(0)
  })

  it('flecha arriba sin resaltado salta a la última opción DE LA LISTA FILTRADA, no del catálogo completo', () => {
    const { combobox } = setup(FILTERED)
    combobox.handleClick()
    combobox.handleKeydown(key('ArrowUp'))
    // Índice 1 = 'staff' (última de FILTERED); en el catálogo completo la última sería
    // 'visitors' (índice 4), que no debería ser alcanzable.
    expect(combobox.highlightedIndex.value).toBe(1)
  })

  it('Enter solo puede confirmar un valor de la lista filtrada, nunca uno excluido', () => {
    const { combobox, onSelect } = setup(FILTERED)
    combobox.handleClick()
    combobox.handleKeydown(key('ArrowDown'))
    combobox.handleKeydown(key('ArrowDown'))
    combobox.handleKeydown(key('Enter'))
    expect(onSelect).toHaveBeenCalledTimes(1)
    const selected = onSelect.mock.calls[0][0]
    expect(FILTERED.map((o) => o.value)).toContain(selected)
    expect(excludedValues).not.toContain(selected)
  })

  it('recorriendo TODAS las flechas posibles, ningún resaltado cae en una opción excluida', () => {
    const { combobox } = setup(FILTERED)
    combobox.handleClick()
    for (let i = 0; i < 10; i++) {
      combobox.handleKeydown(key('ArrowDown'))
      const highlighted = FILTERED[combobox.highlightedIndex.value]
      expect(highlighted).toBeDefined()
      expect(excludedValues).not.toContain(highlighted!.value)
    }
  })
})

describe('useSelectAsyncCombobox — salida y reset', () => {
  it('el blur restaura la etiqueta sin limpiar la selección', () => {
    const { combobox, open, onSelect } = setup(OPTIONS)
    combobox.handleInput('texto que no existe')
    combobox.handleBlur()
    expect(open.value).toBe(false)
    expect(combobox.inputText.value).toBe('Coca-Cola 600ml')
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('cambiar la lista de opciones invalida el resaltado', async () => {
    const { combobox, options } = setup(OPTIONS)
    combobox.handleClick()
    combobox.handleKeydown(key('ArrowDown'))
    expect(combobox.highlightedIndex.value).toBe(0)
    options.value = [{ value: 9, label: 'Agua' }]
    await nextTick()
    expect(combobox.highlightedIndex.value).toBe(-1)
  })

  it('no se mueve el resaltado si la lista está vacía', () => {
    const { combobox } = setup([])
    combobox.handleClick()
    combobox.handleKeydown(key('ArrowDown'))
    expect(combobox.highlightedIndex.value).toBe(-1)
  })
})
