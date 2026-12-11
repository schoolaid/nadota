<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useActionEventsInfinite } from '../composables/useActionEventsInfinite'
import { dedupeActionEvents, isHiddenActionEvent } from '../composables/actionEventDetail'
import { useNotify } from '@/modules/nadota/composables/utilities/useNotify'
import { resolveErrorHandling } from '@/modules/nadota/runtime'
import { Badge } from '@/modules/nadota/ui/badge'
import { Button } from '@/modules/nadota/ui/button'
import { Skeleton } from '@/modules/nadota/ui/skeleton'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/modules/nadota/ui/collapsible'
import { ChevronRight, History, Loader2, ShieldAlert, TriangleAlert } from 'lucide-vue-next'
import ActionEventItem from './ActionEventItem.vue'

interface Props {
  /**
   * URL para obtener los action events
   */
  url: string

  /**
   * Título de la sección (si está vacío, no muestra collapsible)
   */
  title?: string

  /** Etiqueta de cada campo del recurso (columna → «Nombre»); sin ella se muestra la columna. */
  fieldLabels?: Record<string, string>
}

const props = defineProps<Props>()

const { t } = useI18n()
const toast = useNotify()

// Default title using i18n
const effectiveTitle = computed(() => props.title || t('nadota.changeHistory'))

// Modo collapsible solo si hay título
const useCollapsibleMode = computed(() => !!props.title)

// Estado del collapsible - cerrado por defecto
const isOpen = ref(false)

// Composable para manejar los action events con load more
const {
  events,
  totalEvents,
  isLoading,
  isLoadingMore,
  hasMore,
  error,
  errorStatus,
  loadMore,
  reset,
} = useActionEventsInfinite({
  url: props.url,
  perPage: 10,
})

// Sin permiso no tiene caso reintentar: el servidor va a responder lo mismo
const isForbidden = computed(() => errorStatus.value === 403)

/**
 * Lo que se muestra: sin filas de auditoría fallida ni cambios solo técnicos (`isHiddenActionEvent`)
 * y con las parejas viejas de una misma edición juntas (`dedupeActionEvents`).
 */
const visibleEvents = computed(() =>
  dedupeActionEvents(events.value.filter((event) => !isHiddenActionEvent(event))),
)

/**
 * Carga la siguiente página; si falla, los eventos ya cargados se quedan en pantalla
 */
async function handleLoadMore() {
  await loadMore()
  if (!error.value) return
  const handling = resolveErrorHandling(error.value, 'query')
  if (!handling.handled) toast.error(t('nadota.errorLoadingData'), handling.toast)
}

// Si una página trae casi puro ruido escondido, la lista quedaría vacía o en un «Cargar más»
// sin nada arriba: se pide la siguiente sola hasta tener algo que mostrar.
watch(
  [visibleEvents, isLoading, isLoadingMore],
  () => {
    if (isLoading.value || isLoadingMore.value || error.value) return
    if (hasMore.value && visibleEvents.value.length < 5) void handleLoadMore()
  },
  { immediate: true },
)
</script>

<template>
  <div class="w-full">
    <!-- Modo Collapsible (con título) -->
    <Collapsible v-if="useCollapsibleMode" v-model:open="isOpen" class="w-full">
      <div class="flex items-center justify-between gap-3 p-3 bg-card shadow-sm rounded-md">
        <CollapsibleTrigger class="flex items-center gap-2 group cursor-pointer">
          <ChevronRight
            class="h-4 w-4 text-muted-foreground/60 transition-transform duration-200"
            :class="{ 'rotate-90': isOpen }"
          />
          <History class="h-4 w-4 text-muted-foreground/60" />
          <h3 class="text-sm font-semibold text-foreground">{{ effectiveTitle }}</h3>
          <Badge variant="secondary" class="px-2 py-0.5 text-xs font-medium">
            {{ totalEvents }} {{ t('nadota.events') }}
          </Badge>
        </CollapsibleTrigger>
      </div>

      <CollapsibleContent class="pt-3">
        <div class="rounded-md bg-card shadow-sm p-4">
          <div class="space-y-3">
            <!-- Loading State -->
            <template v-if="isLoading">
              <div v-for="i in 3" :key="i" class="flex items-start gap-3">
                <Skeleton class="h-7 w-7 rounded-full shrink-0" />
                <div class="flex-1 space-y-2">
                  <Skeleton class="h-4 w-48" />
                  <Skeleton class="h-3 w-24" />
                </div>
              </div>
            </template>

            <!-- Error State -->
            <div v-else-if="error && events.length === 0" class="py-8 px-4">
              <div class="flex flex-col items-center justify-center">
                <component
                  :is="isForbidden ? ShieldAlert : TriangleAlert"
                  class="w-5 h-5 text-destructive/70 mb-2"
                />
                <h4 class="text-sm font-medium text-foreground mb-0.5">
                  {{ isForbidden ? t('nadota.common.noPermissionTitle') : t('nadota.errorLoadingData') }}
                </h4>
                <p v-if="isForbidden" class="text-xs text-muted-foreground/70 text-center">
                  {{ t('nadota.common.noPermission') }}
                </p>
                <Button v-else variant="outline" size="sm" class="mt-3" @click="reset">
                  {{ t('nadota.retry') }}
                </Button>
              </div>
            </div>

            <!-- Empty State -->
            <div v-else-if="visibleEvents.length === 0 && !hasMore" class="py-8 px-4">
              <div class="flex flex-col items-center justify-center">
                <History class="w-5 h-5 text-muted-foreground/50 mb-2" />
                <h4 class="text-sm font-medium text-foreground mb-0.5">{{ t('nadota.noHistoryTitle') }}</h4>
                <p class="text-xs text-muted-foreground/70 text-center">{{ t('nadota.noEventsRecorded') }}</p>
              </div>
            </div>

            <!-- Línea de tiempo -->
            <template v-else>
              <ol>
                <ActionEventItem
                  v-for="(event, index) in visibleEvents"
                  :key="event.id"
                  :event="event"
                  :is-last="index === visibleEvents.length - 1"
            :field-labels="fieldLabels"
                />
              </ol>

              <div v-if="hasMore" class="pt-2">
                <Button variant="outline" size="sm" class="w-full" :disabled="isLoadingMore" @click="handleLoadMore">
                  <Loader2 v-if="isLoadingMore" class="h-4 w-4 mr-2 animate-spin" />
                  {{ isLoadingMore ? t('nadota.common.loading') : t('nadota.loadMore') }}
                </Button>
              </div>
              <p v-else class="pt-1 pl-10 text-xs text-muted-foreground/60">{{ t('nadota.historyStart') }}</p>
            </template>
          </div>
        </div>
      </CollapsibleContent>
    </Collapsible>

    <!-- Modo directo (sin título - para Sheet). El margen lateral es propio: los paneles que lo
         montan (ficha genérica, cliente, orden) lo ponen en un div sin padding horizontal. -->
    <div v-else class="space-y-3 px-4">
      <!-- Loading State -->
      <template v-if="isLoading">
        <div v-for="i in 5" :key="i" class="flex items-start gap-3">
          <Skeleton class="h-7 w-7 rounded-full shrink-0" />
          <div class="flex-1 space-y-2">
            <Skeleton class="h-4 w-48" />
            <Skeleton class="h-3 w-24" />
          </div>
        </div>
      </template>

      <!-- Error State -->
      <div v-else-if="error && events.length === 0" class="py-10 px-4">
        <div class="flex flex-col items-center justify-center">
          <div
            class="flex items-center justify-center w-12 h-12 rounded-full bg-destructive/10 border border-destructive/20 mb-3"
          >
            <component
              :is="isForbidden ? ShieldAlert : TriangleAlert"
              class="w-5 h-5 text-destructive/70"
            />
          </div>
          <h4 class="text-sm font-medium text-foreground mb-0.5">
            {{ isForbidden ? t('nadota.common.noPermissionTitle') : t('nadota.errorLoadingData') }}
          </h4>
          <p v-if="isForbidden" class="text-xs text-muted-foreground/70 text-center">
            {{ t('nadota.common.noPermission') }}
          </p>
          <Button v-else variant="outline" size="sm" class="mt-3" @click="reset">
            {{ t('nadota.retry') }}
          </Button>
        </div>
      </div>

      <!-- Empty State -->
      <div v-else-if="visibleEvents.length === 0 && !hasMore" class="py-10 px-4">
        <div class="flex flex-col items-center justify-center">
          <div
            class="flex items-center justify-center w-12 h-12 rounded-full bg-secondary/40 border border-border mb-3"
          >
            <History class="w-5 h-5 text-muted-foreground/50" />
          </div>
          <h4 class="text-sm font-medium text-foreground mb-0.5">{{ t('nadota.noHistoryTitle') }}</h4>
          <p class="text-xs text-muted-foreground/70 text-center">{{ t('nadota.noEventsRecorded') }}</p>
        </div>
      </div>

      <!-- Línea de tiempo -->
      <template v-else>
        <ol>
          <ActionEventItem
            v-for="(event, index) in visibleEvents"
            :key="event.id"
            :event="event"
            :is-last="index === visibleEvents.length - 1"
            :field-labels="fieldLabels"
          />
        </ol>

        <div v-if="hasMore" class="pt-2">
          <Button variant="outline" size="sm" class="w-full" :disabled="isLoadingMore" @click="handleLoadMore">
            <Loader2 v-if="isLoadingMore" class="h-4 w-4 mr-2 animate-spin" />
            {{ isLoadingMore ? t('nadota.common.loading') : t('nadota.loadMore') }}
          </Button>
        </div>
        <p v-else class="pt-1 pl-10 text-xs text-muted-foreground/60">{{ t('nadota.historyStart') }}</p>
      </template>
    </div>
  </div>
</template>
