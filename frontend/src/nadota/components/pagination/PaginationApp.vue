<script setup lang="ts">
import { Button } from '@/modules/nadota/ui/button'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/modules/nadota/ui/select'
import { computed } from 'vue'
import { useMediaQuery } from '@vueuse/core'
import { usePagination } from '@/modules/nadota'
import { RefreshCw, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-vue-next'

interface Props {
  masterKey: string
  perPageOptions?: number[]
  refetch?: () => Promise<any>
  isFetching?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  masterKey: 'default',
  perPageOptions: () => [10, 15, 25, 50, 100],
  refetch: undefined,
  isFetching: false
})

const key = computed(() => props.masterKey)
const { getMeta, setPage, setPerPage, getPagination } = usePagination(key)

// Mismo corte que `sm:` de Tailwind. En móvil la ventana baja a 3 páginas: con 5 más los
// botones de primera/última, la fila medía ~390px y se salía de la card en un teléfono.
const isSmUp = useMediaQuery('(min-width: 640px)')

const handlePerPageChange = (value: string) => {
  setPerPage(Number(value))
  setPage(1) // Reset to first page when changing perPage
}

const handleRefresh = async () => {
  if (props.refetch) {
    await props.refetch()
  }
}


/**
 * Calcula el rango de páginas a mostrar (ventana deslizante)
 * Siempre intenta mostrar la página actual en el centro
 */
const visiblePageRange = computed(() => {
  const currentPage = getPagination.value.page
  const lastPage = getMeta.value?.last_page || 1
  const maxVisible = isSmUp.value ? 5 : 3 // Número máximo de botones de página a mostrar

  if (lastPage <= maxVisible) {
    // Si hay pocas páginas, mostrar todas
    return Array.from({ length: lastPage }, (_, i) => i + 1)
  }

  // Calcular el rango centrado en la página actual
  const halfWindow = Math.floor(maxVisible / 2)
  let start = currentPage - halfWindow
  let end = currentPage + halfWindow

  // Ajustar si estamos cerca del inicio
  if (start < 1) {
    start = 1
    end = maxVisible
  }

  // Ajustar si estamos cerca del final
  if (end > lastPage) {
    end = lastPage
    start = lastPage - maxVisible + 1
  }

  return Array.from({ length: end - start + 1 }, (_, i) => start + i)
})

/**
 * Determina si mostrar ellipsis al inicio
 */
const showStartEllipsis = computed(() => {
  const range = visiblePageRange.value
  return range.length > 0 && range[0] > 2
})

/**
 * Determina si mostrar ellipsis al final
 */
const showEndEllipsis = computed(() => {
  const range = visiblePageRange.value
  const lastPage = getMeta.value?.last_page || 1
  return range.length > 0 && range[range.length - 1] < lastPage - 1
})

/**
 * Determina si mostrar el botón de la primera página separado
 */
const showFirstPageButton = computed(() => {
  const range = visiblePageRange.value
  return range.length > 0 && range[0] > 1
})

/**
 * Determina si mostrar el botón de la última página separado
 */
const showLastPageButton = computed(() => {
  const range = visiblePageRange.value
  const lastPage = getMeta.value?.last_page || 1
  return range.length > 0 && range[range.length - 1] < lastPage
})
</script>

<template>
  <div v-if="getMeta" class="w-full p-2 px-3 sm:px-4 flex flex-wrap items-center gap-2 sm:gap-3">
    <!-- Pagination Controls -->
    <div class="flex items-center gap-1 flex-shrink-0 flex-wrap">
      <!-- First Page (en móvil sobra: el botón "1" de la ventana ya lleva ahí) -->
      <Button
        variant="outline"
        size="sm"
        class="hidden sm:inline-flex h-8 w-8 p-0"
        :disabled="getPagination.page === 1"
        @click="setPage(1)"
        :title="$t('nadota.firstPage')"
      >
        <ChevronsLeft class="h-4 w-4" />
      </Button>

      <!-- Previous Page -->
      <Button
        variant="outline"
        size="sm"
        class="h-8 w-8 p-0"
        :disabled="getPagination.page === 1"
        @click="setPage(getPagination.page - 1)"
        :title="$t('nadota.previousPage')"
      >
        <ChevronLeft class="h-4 w-4" />
      </Button>

      <!-- Page Numbers with sliding window -->
      <!-- First page button (if not in range) -->
      <Button
        v-if="showFirstPageButton"
        variant="outline"
        size="sm"
        class="h-8 w-8 p-0"
        @click="setPage(1)"
      >
        1
      </Button>

      <!-- Start ellipsis -->
      <span
        v-if="showStartEllipsis"
        class="h-8 w-8 flex items-center justify-center text-muted-foreground text-sm"
      >
        ...
      </span>

      <!-- Visible page range -->
      <Button
        v-for="pageNum in visiblePageRange"
        :key="pageNum"
        variant="outline"
        size="sm"
        class="h-8 w-8 p-0"
        :class="{
          // Los dark: repiten el relleno: el dark:bg-muted/40 del outline le gana al bg-primary.
          'bg-primary text-primary-foreground hover:bg-primary/90 dark:bg-primary dark:border-primary dark:hover:bg-primary/90': pageNum === getPagination.page
        }"
        @click="setPage(pageNum)"
      >
        {{ pageNum }}
      </Button>

      <!-- End ellipsis -->
      <span
        v-if="showEndEllipsis"
        class="h-8 w-8 flex items-center justify-center text-muted-foreground text-sm"
      >
        ...
      </span>

      <!-- Last page button (if not in range) -->
      <Button
        v-if="showLastPageButton"
        variant="outline"
        size="sm"
        class="h-8 w-8 p-0"
        @click="setPage(getMeta.last_page)"
      >
        {{ getMeta.last_page }}
      </Button>

      <!-- Next Page -->
      <Button
        variant="outline"
        size="sm"
        class="h-8 w-8 p-0"
        :disabled="getPagination.page === getMeta.last_page"
        @click="setPage(getPagination.page + 1)"
        :title="$t('nadota.nextPage')"
      >
        <ChevronRight class="h-4 w-4" />
      </Button>

      <!-- Last Page (en móvil sobra: el número de la última página ya se ve) -->
      <Button
        variant="outline"
        size="sm"
        class="hidden sm:inline-flex h-8 w-8 p-0"
        :disabled="getPagination.page === getMeta.last_page"
        @click="setPage(getMeta.last_page)"
        :title="$t('nadota.lastPage')"
      >
        <ChevronsRight class="h-4 w-4" />
      </Button>
    </div>

    <!-- Right side controls: en móvil bajan a su propia fila (resumen a la izquierda,
         refrescar + por página a la derecha) -->
    <div class="flex items-center gap-3 flex-shrink-0 w-full sm:w-auto sm:ml-auto">
      <!-- Total / Range Summary -->
      <span
        class="mr-auto sm:mr-0 text-sm text-muted-foreground whitespace-nowrap"
        :title="$t('nadota.totalRecords', { total: getMeta.total })"
      >
        {{ $t('nadota.paginationSummary', { from: getMeta.from, to: getMeta.to, total: getMeta.total }) }}
      </span>

      <!-- Refresh Button -->
      <Button
        v-if="props.refetch"
        variant="outline"
        size="sm"
        class="h-8 w-8 p-0 flex-shrink-0"
        :disabled="isFetching"
        @click="handleRefresh"
        :title="$t('nadota.refresh')"
      >
        <RefreshCw
          class="h-4 w-4"
          :class="{ 'animate-spin': isFetching }"
        />
      </Button>

      <!-- Per Page Selector -->
      <div class="flex items-center gap-2 flex-shrink-0">
        <span class="hidden sm:inline text-sm text-muted-foreground whitespace-nowrap">{{ $t('nadota.itemsPerPage') }}:</span>
        <Select :model-value="String(getPagination.perPage)" @update:model-value="(value) => handlePerPageChange(String(value))">
          <SelectTrigger class="h-8 w-[70px]" :aria-label="$t('nadota.itemsPerPage')">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem
                v-for="option in perPageOptions"
                :key="option"
                :value="String(option)"
              >
                {{ option }}
              </SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
    </div>
  </div>
</template>

<style scoped></style>
