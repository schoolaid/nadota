import { ref, watch, type Ref } from 'vue'
import type { SelectAsyncOption } from './SelectAsync.vue'

/**
 * Forma mínima de un evento de teclado. Se declara así (en vez de KeyboardEvent)
 * para poder testear el composable en el entorno `node` de vitest, donde no hay DOM.
 */
export interface ComboboxKeyEvent {
  key: string
  preventDefault: () => void
}

export interface UseSelectAsyncComboboxOptions {
  /** Estado de apertura del popover. Lo posee SelectAsync.vue (v-model:open). */
  open: Ref<boolean>
  /** Etiqueta a mostrar cuando el usuario no está escribiendo. */
  displayText: Ref<string>
  /** Opciones actualmente cargadas. */
  options: Ref<SelectAsyncOption[]>
  /** Valor seleccionado, para posicionar el resaltado al abrir. */
  selectedValue: Ref<string | number | null | undefined>
  /** Dispara la búsqueda. El debounce lo maneja SelectAsync.vue. */
  onSearch: (query: string) => void
  /** Descarta la búsqueda en curso (sin emitir el evento `search`). */
  onResetSearch: () => void
  /** Confirma una selección. */
  onSelect: (value: string | number) => void
}

/**
 * Máquina de estados del trigger-como-buscador de SelectAsync.
 *
 * No toca el DOM: el select-all al enfocar y el scroll-into-view del resaltado
 * los hace SelectAsync.vue sobre los elementos reales.
 */
export function useSelectAsyncCombobox(opts: UseSelectAsyncComboboxOptions) {
  const inputText = ref(opts.displayText.value)
  const isSearching = ref(false)
  const highlightedIndex = ref(-1)

  // Mientras no se busca, el input refleja la etiqueta seleccionada.
  watch(opts.displayText, (text) => {
    if (!isSearching.value) inputText.value = text
  })

  // Una lista nueva invalida el resaltado anterior.
  watch(opts.options, () => {
    highlightedIndex.value = -1
  })

  function indexOfSelected(): number {
    const value = opts.selectedValue.value
    if (value === null || value === undefined) return -1
    return opts.options.value.findIndex((option) => String(option.value) === String(value))
  }

  function openPanel() {
    if (opts.open.value) return
    opts.open.value = true
    highlightedIndex.value = indexOfSelected()
  }

  function closePanel() {
    opts.open.value = false
    highlightedIndex.value = -1
  }

  /** Vuelve a mostrar la etiqueta y descarta la búsqueda. No toca el valor seleccionado. */
  function restore() {
    isSearching.value = false
    inputText.value = opts.displayText.value
    opts.onResetSearch()
  }

  function handleClick() {
    openPanel()
  }

  function handleInput(value: string) {
    isSearching.value = true
    inputText.value = value
    openPanel()
    // Escribir siempre parte de cero: la lista aún es la de la búsqueda anterior.
    highlightedIndex.value = -1
    opts.onSearch(value)
  }

  function selectOption(value: string | number) {
    const option = opts.options.value.find((item) => String(item.value) === String(value))
    opts.onSelect(value)
    isSearching.value = false
    // Explícito en vez de depender del watch de displayText, que corre en el
    // siguiente flush y podría dejar el input con el texto de búsqueda.
    if (option) inputText.value = String(option.label)
    closePanel()
  }

  function move(delta: number) {
    const total = opts.options.value.length
    if (total === 0) return
    const current = highlightedIndex.value
    highlightedIndex.value =
      current === -1 ? (delta > 0 ? 0 : total - 1) : (current + delta + total) % total
  }

  function handleKeydown(event: ComboboxKeyEvent) {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        if (!opts.open.value) openPanel()
        else move(1)
        return

      case 'ArrowUp':
        event.preventDefault()
        if (!opts.open.value) openPanel()
        else move(-1)
        return

      case 'Enter': {
        // Panel cerrado: no se intercepta, el formulario submitea como siempre.
        if (!opts.open.value) return
        event.preventDefault()
        const option = opts.options.value[highlightedIndex.value]
        if (option) selectOption(option.value)
        else closePanel()
        return
      }

      case 'Escape':
        if (!opts.open.value) return
        event.preventDefault()
        closePanel()
        restore()
        return

      case 'Tab':
        // Sin preventDefault: el foco debe seguir avanzando.
        if (!opts.open.value) return
        closePanel()
        restore()
        return
    }
  }

  function handleBlur() {
    closePanel()
    restore()
  }

  return {
    inputText,
    isSearching,
    highlightedIndex,
    openPanel,
    closePanel,
    restore,
    handleClick,
    handleInput,
    handleKeydown,
    handleBlur,
    selectOption,
  }
}
