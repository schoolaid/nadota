<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ActionEvent } from '@/modules/nadota/types/ActionEvent'
import {
  actionFailureReason,
  getActionEventActor,
  getActionEventDetail,
  isTechnicalKey,
  normalizeActionName,
} from '../composables/actionEventDetail'
import { useNotify } from '@/modules/nadota/composables/utilities/useNotify'
import {
  ChevronDown,
  History,
  Plus,
  Pencil,
  Trash2,
  RotateCcw,
  Link2,
  Unlink,
  RefreshCw,
  XCircle,
  Check,
} from 'lucide-vue-next'

/**
 * Una entrada de la línea de tiempo del historial de cambios: «Admin editó Logo, Imagen · hace 2 h»
 * y, a demanda, la tabla antes/después.
 */
const props = defineProps<{
  event: ActionEvent
  /** Última de la lista: no dibuja el tramo de línea hacia la siguiente. */
  isLast?: boolean
  /** Columna → etiqueta del campo en la ficha («Nombre»). */
  fieldLabels?: Record<string, string>
}>()

const { t, te, locale } = useI18n()
const toast = useNotify()

const action = computed(() => normalizeActionName(props.event.name))
const rawDetail = computed(() => getActionEventDetail(props.event))
// Sin columnas técnicas (`updated_at`…): no las cambió nadie a propósito
const detail = computed(() => ({
  ...rawDetail.value,
  keys: rawDetail.value.keys.filter((key) => !isTechnicalKey(key)),
  rows: rawDetail.value.rows.filter((row) => !isTechnicalKey(row.key)),
}))
const actor = computed(() => getActionEventActor(props.event))
/** Un job llega con su clase completa (`App\Jobs\…`): basta el nombre. */
const processLabel = computed(() => actor.value.process?.split('\\').pop() ?? '')
const isRelation = computed(() => ['attach', 'detach', 'sync'].includes(action.value))

const actorName = computed(() => {
  if (actor.value.kind === 'system') return t('nadota.system')
  return actor.value.name || t('nadota.user')
})

/** Verbo traducido; si la acción no es CRUD (`action:<key>`) usa la etiqueta del backend. */
const verb = computed(() => {
  const key = `nadota.historyAction.${action.value}`
  return te(key) ? t(key) : props.event.nameLabel || props.event.name
})

const icon = computed(() => {
  switch (action.value) {
    case 'create':
      return Plus
    case 'update':
      return Pencil
    case 'delete':
    case 'forceDelete':
      return Trash2
    case 'restore':
      return RotateCcw
    case 'attach':
      return Link2
    case 'detach':
      return Unlink
    case 'sync':
      return RefreshCw
    default:
      return History
  }
})

const iconColor = computed(() => {
  if (action.value === 'create' || action.value === 'attach') return 'text-primary'
  if (action.value === 'delete' || action.value === 'forceDelete' || action.value === 'detach')
    return 'text-destructive'
  if (action.value === 'restore') return 'text-chart-2'
  return 'text-muted-foreground'
})

function formatFieldKey(key: string): string {
  const label = props.fieldLabels?.[key] ?? props.fieldLabels?.[key.replace(/_id$/, '')]
  if (label) return label
  return key
    .replace(/_id$/, '')
    .replace(/_/g, ' ')
    .replace(/([A-Z])/g, ' $1')
    .trim()
    .toLowerCase()
    .replace(/^\w/, (c) => c.toUpperCase())
}

const relationName = computed(() => {
  const fields = props.event.fields
  if (!fields || Array.isArray(fields) || typeof fields !== 'object') return null
  const relation = (fields as Record<string, unknown>).relation
  return relation != null ? String(relation) : null
})

/** Qué tocó, en la misma frase: campos editados o la relación afectada. */
const summary = computed(() => {
  if (isRelation.value) return relationName.value ? formatFieldKey(relationName.value) : ''
  if (action.value !== 'update') return ''
  // Valores enmascarados (contraseña) llegan iguales antes y después y no cuentan como `keys`:
  // entonces se nombran las filas de la tabla
  const source = detail.value.keys.length > 0 ? detail.value.keys : detail.value.rows.map((row) => row.key)
  const keys = source.map(formatFieldKey)
  if (keys.length <= 3) return keys.join(', ')
  return `${keys.slice(0, 3).join(', ')} +${keys.length - 3}`
})

const hasDetail = computed(() => detail.value.rows.length > 0)
const expanded = ref(false)

function formatDate(dateString: string): string {
  return new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(dateString),
  )
}

/** Relativa la primera semana; después la fecha con el mes en letras (sin el ambiguo 7/3/26). */
const when = computed(() => {
  const diffMs = Date.now() - new Date(props.event.createdAt).getTime()
  const mins = Math.floor(diffMs / 60000)
  const hours = Math.floor(diffMs / 3600000)
  const days = Math.floor(diffMs / 86400000)
  if (mins < 1) return t('nadota.now')
  if (mins < 60) return t('nadota.timeAgoMinutes', { count: mins })
  if (hours < 24) return t('nadota.timeAgoHours', { count: hours })
  if (days < 7) return t('nadota.timeAgoDays', { count: days })
  return formatDate(props.event.createdAt)
})

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return '—'
  if (typeof value === 'boolean') return value ? t('nadota.yes') : t('nadota.no')
  if (typeof value === 'object') return JSON.stringify(value, null, 2)
  return String(value)
}

const copied = ref(false)
async function copyId() {
  try {
    await navigator.clipboard.writeText(String(props.event.id))
    copied.value = true
    toast.success(t('nadota.common.copiedToClipboard'))
    setTimeout(() => (copied.value = false), 2000)
  } catch {
    toast.error(t('nadota.errorCopying'))
  }
}
</script>

<template>
  <li class="relative flex gap-3 pb-5 last:pb-0">
    <!-- Tramo de la línea de tiempo hasta el siguiente evento -->
    <span
      v-if="!isLast"
      class="absolute left-[13px] top-8 -bottom-0 w-px bg-border"
      aria-hidden="true"
    />

    <div
      class="relative z-[1] flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border bg-card"
    >
      <component :is="icon" class="h-3.5 w-3.5" :class="iconColor" />
    </div>

    <div class="min-w-0 flex-1 pt-1">
      <p class="text-sm leading-snug">
        <span
          class="font-medium"
          :class="actor.kind === 'system' ? 'text-muted-foreground' : 'text-foreground'"
          :title="actor.email || actor.process || undefined"
          >{{ actorName }}</span
        >
        <span class="ml-1 text-muted-foreground">{{ verb }}</span>
        <span v-if="summary" class="ml-1 text-foreground">{{ summary }}</span>
      </p>
      <p class="mt-0.5 text-xs text-muted-foreground/70" :title="formatDate(event.createdAt)">
        {{ when }}
      </p>

      <!-- Un fallo de verdad de la acción (los de la propia auditoría ya vienen filtrados) -->
      <p
        v-if="event.status === 'failed'"
        class="mt-1.5 flex items-start gap-1.5 text-xs text-destructive"
      >
        <XCircle class="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span class="break-words">{{ actionFailureReason(event) ?? t('nadota.actionError') }}</span>
      </p>

      <button
        v-if="hasDetail"
        type="button"
        class="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline underline-offset-2"
        @click="expanded = !expanded"
      >
        {{ t('nadota.viewChanges', { count: detail.rows.length }) }}
        <ChevronDown class="h-3.5 w-3.5 transition-transform" :class="{ 'rotate-180': expanded }" />
      </button>

      <div v-if="expanded" class="mt-2 overflow-hidden rounded-md border border-border">
        <table class="w-full text-xs">
          <thead class="bg-secondary/40">
            <tr>
              <th class="w-[30%] px-3 py-1.5 text-left font-medium text-muted-foreground">
                {{ t('nadota.fieldColumn') }}
              </th>
              <th v-if="detail.hasBefore" class="px-3 py-1.5 text-left font-medium text-muted-foreground">
                {{ t('nadota.beforeValue') }}
              </th>
              <th v-if="detail.hasAfter" class="px-3 py-1.5 text-left font-medium text-muted-foreground">
                {{ t('nadota.afterValue') }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in detail.rows" :key="row.key" class="border-t border-border/60">
              <td class="px-3 py-1.5 align-top font-medium text-muted-foreground">
                {{ formatFieldKey(row.key) }}
              </td>
              <td v-if="detail.hasBefore" class="px-3 py-1.5 align-top">
                <pre
                  class="m-0 whitespace-pre-wrap break-words font-sans text-xs text-muted-foreground line-through decoration-muted-foreground/40"
                  >{{ formatValue(row.before) }}</pre
                >
              </td>
              <td v-if="detail.hasAfter" class="px-3 py-1.5 align-top">
                <pre class="m-0 whitespace-pre-wrap break-words font-sans text-xs text-foreground">{{
                  formatValue(row.after)
                }}</pre>
              </td>
            </tr>
          </tbody>
        </table>
        <div class="flex flex-wrap gap-3 border-t border-border/60 px-3 py-1.5 text-[11px] text-muted-foreground/70">
          <button type="button" class="inline-flex items-center gap-1 hover:text-foreground" @click="copyId">
            ID {{ event.id }}
            <Check v-if="copied" class="h-3 w-3 text-chart-2" />
          </button>
          <span>{{ formatDate(event.createdAt) }}</span>
          <span v-if="actor.email">{{ actor.email }}</span>
          <span v-if="actor.process" :title="actor.process">{{ processLabel }}</span>
        </div>
      </div>
    </div>
  </li>
</template>
