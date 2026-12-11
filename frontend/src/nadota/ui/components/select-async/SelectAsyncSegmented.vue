<!-- SelectAsyncSegmented.vue -->
<script setup lang="ts">
/**
 * Mismo contrato que `<SelectAsync>` (mismo `optionsUrl`, mismo `update:modelValue`,
 * mismo `select`), pero pinta las opciones como **segmentos a la vista** en vez de un
 * desplegable: un clic elige, y de paso se ve cuántas opciones hay sin abrir nada.
 *
 * Pensado para catálogos cortos y estables que el usuario cambia seguido — tipo de
 * cliente, tipo de producto — donde un dropdown cobra dos clics por cada cambio.
 *
 * **Cae solo al `<SelectAsync>`** cuando las opciones no entran como segmentos
 * (`> maxSegments`) o cuando el catálogo viene vacío: así el consumidor no tiene que
 * adivinar cuántas opciones publica el tenant. Comparte el cache de TanStack con el
 * select (misma `queryKey` de `useSelectAsyncQuery`), así que montar los dos contra la
 * misma URL no duplica requests.
 */
import { computed, ref, watch } from 'vue'
import type { HTMLAttributes } from 'vue'
import { cn } from '@/modules/nadota/utils/cn'
import { filterAllowedOptions } from '@/modules/nadota/utils/filterAllowedOptions'
import { useSelectAsyncQuery } from './useSelectAsyncQuery'
import SelectAsync, { type SelectAsyncOption } from './SelectAsync.vue'

const props = withDefaults(
  defineProps<{
    modelValue?: string | number | null
    optionsUrl: string
    /** Solo para el fallback a `<SelectAsync>`. */
    placeholder?: string
    /** Solo para el fallback: etiqueta del valor inicial mientras no hay opciones. */
    selectedLabel?: string
    disabled?: boolean
    /** Con más opciones que esto, se renderiza el `<SelectAsync>` de siempre. */
    maxSegments?: number
    /** Accesible: el grupo no tiene `<Label>` propio en todos los usos. */
    ariaLabel?: string
    /**
     * Si viene, solo se pintan las opciones cuyo `value` esté acá. Vacío/ausente = todas.
     * Fail-open vía `filterAllowedOptions`: si la intersección queda vacía se muestran todas.
     *
     * **No es un invariante forzado por el componente**: si `modelValue` no está entre las
     * permitidas, ningún segmento queda marcado (`isSelected` compara por valor, no busca en
     * la lista) — mismo caso que cuando el valor todavía no llegó del catálogo, y dispara el
     * mismo aviso de consola en dev (ver el `watch` de abajo). Sembrar un valor ya permitido
     * es responsabilidad de quien usa el componente.
     */
    allowedValues?: (string | number)[]
    /**
     * Va al contenedor. Los segmentos declaran `text-transform: inherit`, así que un
     * `capitalize` de acá sí les llega — el UA stylesheet le pone `none` a todo `<button>`
     * y sin ese `inherit` la herencia normal no ocurre.
     */
    class?: HTMLAttributes['class']
  }>(),
  {
    disabled: false,
    maxSegments: 6,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string | number | null]
  select: [item: SelectAsyncOption | null]
}>()

const optionsUrl = computed(() => props.optionsUrl)
// `searchQuery` fijo en '': el catálogo es corto, se trae entero una vez.
const { options, loading } = useSelectAsyncQuery({
  optionsUrl,
  searchQuery: ref(''),
  enabled: computed(() => !!props.optionsUrl),
})

// `options` cruda solo se usa para derivar esto. Todo lo demás (segmentos, roving tabindex,
// flechas, aviso de dev) tiene que leer `visibleOptions`: si alguno siguiera indexando la
// lista sin filtrar, las flechas elegirían una opción que no está pintada.
const visibleOptions = computed(() => filterAllowedOptions(options.value, props.allowedValues))

/** Segmentos solo si hay opciones y son pocas; si no, el desplegable de siempre. */
const asSegments = computed(
  () => visibleOptions.value.length > 0 && visibleOptions.value.length <= props.maxSegments,
)

const isSelected = (value: string | number) => String(props.modelValue ?? '') === String(value)

function pick(option: SelectAsyncOption) {
  if (props.disabled || isSelected(option.value)) return
  emit('update:modelValue', option.value)
  emit('select', option)
}

/**
 * Flechas para moverse entre segmentos, como un radiogroup nativo: mover el foco YA
 * elige (es lo que espera un segmented control, y evita un "seleccionado" que no
 * coincide con lo que está enfocado).
 */
function onKeydown(event: KeyboardEvent, index: number) {
  const total = visibleOptions.value.length
  if (total === 0) return
  const delta =
    event.key === 'ArrowRight' || event.key === 'ArrowDown'
      ? 1
      : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
        ? -1
        : 0
  if (!delta) return
  event.preventDefault()
  // El módulo mantiene el índice dentro del rango, pero indexar un array siempre puede dar
  // `undefined` para el compilador; sin opción no hay nada que elegir ni a dónde mover el foco.
  const nextIndex = (index + delta + total) % total
  const next = visibleOptions.value[nextIndex]
  if (!next) return
  pick(next)
  const el = event.currentTarget as HTMLElement | null
  const sibling = el?.parentElement?.querySelectorAll<HTMLElement>('[role="radio"]')[nextIndex]
  sibling?.focus()
}

/**
 * Roving tabindex: un solo segmento entra en el orden de tabulación (el elegido, o el
 * primero si no hay nada elegido) — tabular no debería recorrer las N opciones.
 */
const focusableIndex = computed(() => {
  const index = visibleOptions.value.findIndex((option) => isSelected(option.value))
  return index >= 0 ? index : 0
})

// El valor puede llegar antes que el catálogo (configuración rápida, hidratación en
// edición). Si al llegar las opciones ese valor no existe entre ellas, ningún segmento
// queda marcado y —a diferencia del select— no hay placeholder que lo delate: se avisa
// por consola en dev, que es donde se puede corregir la preselección guardada.
if (import.meta.env.DEV) {
  watch([visibleOptions, () => props.modelValue], ([opts, value]) => {
    if (!opts.length || value == null || value === '') return
    if (!opts.some((option) => String(option.value) === String(value))) {
      console.warn('[SelectAsyncSegmented] value not present in options:', value, props.optionsUrl)
    }
  })
}
</script>

<template>
  <!--
    Sin caja contenedora: los chips solos ya se leen como un grupo, y una caja gris con borde
    encima de una fila de campos con borde dejaba tres marcos anidados. El estado elegido usa
    el mismo lenguaje que el ítem activo del menú lateral — tinte de `primary` + texto
    `primary` —, que funciona en los dos temas (una pastilla `bg-background` se veía más CLARA
    que su fondo en claro y más OSCURA en oscuro, o sea al revés según el tema).
    El foco va por `outline` y no por `ring`: el chip elegido ya usa `ring` para su contorno.
  -->
  <div v-if="asSegments" :class="cn('min-w-0', props.class)">
    <div
      role="radiogroup"
      :aria-label="ariaLabel"
      class="flex max-w-full flex-wrap items-center gap-1"
      :class="disabled && 'pointer-events-none opacity-50'"
    >
      <button
        v-for="(option, index) in visibleOptions"
        :key="option.value"
        type="button"
        role="radio"
        :aria-checked="isSelected(option.value)"
        :tabindex="index === focusableIndex ? 0 : -1"
        :disabled="disabled"
        class="h-8 max-w-full truncate rounded-lg px-3 text-sm font-medium transition-colors outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring/60 [text-transform:inherit]"
        :class="
          isSelected(option.value)
            ? 'bg-primary/10 text-primary ring-1 ring-inset ring-primary/25'
            : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
        "
        @click="pick(option)"
        @keydown="onKeydown($event, index)"
      >
        {{ option.label }}
      </button>
    </div>
  </div>

  <!-- Sin catálogo todavía: placeholder del mismo alto, para que no salte el layout. -->
  <div
    v-else-if="loading && !visibleOptions.length"
    :class="cn('min-w-0', props.class)"
    aria-hidden="true"
  >
    <div class="flex items-center gap-1">
      <span v-for="n in 3" :key="n" class="h-8 w-20 animate-pulse rounded-lg bg-muted" />
    </div>
  </div>

  <!-- Demasiadas opciones (o ninguna): el desplegable de siempre. -->
  <SelectAsync
    v-else
    :model-value="modelValue ?? null"
    :options-url="optionsUrl"
    :placeholder="placeholder"
    :selected-label="selectedLabel"
    :initial-value-id="modelValue || undefined"
    :disabled="disabled"
    :allowed-values="allowedValues"
    :class="props.class"
    @update:model-value="emit('update:modelValue', $event)"
    @select="emit('select', $event)"
  />
</template>
