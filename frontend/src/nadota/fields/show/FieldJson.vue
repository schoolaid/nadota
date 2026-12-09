<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'

const props = defineProps<BaseFieldProps>()

const { t } = useI18n()
const value = useFieldValue(() => props.field, () => props.item)
const copied = ref(false)
const indent = computed(() => Number(props.field.componentProps?.indentSize) || 2)

const formattedJson = computed(() => {
  if (value.value === null || value.value === undefined) {
    return null
  }

  try {
    const data = typeof value.value === 'string' ? JSON.parse(value.value) : value.value
    return JSON.stringify(data, null, indent.value)
  } catch {
    return String(value.value)
  }
})

async function copyToClipboard() {
  if (!formattedJson.value) return
  await navigator.clipboard.writeText(formattedJson.value)
  copied.value = true
  setTimeout(() => (copied.value = false), 2000)
}
</script>

<template>
  <div class="min-w-0 overflow-hidden">
    <div v-if="formattedJson" class="relative group">
      <button
        class="absolute top-2 right-2 z-10 p-1 rounded text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors opacity-0 group-hover:opacity-100"
        :title="copied ? t('nadota.common.copied') : t('nadota.common.copy')"
        :aria-label="copied ? t('nadota.common.copied') : t('nadota.common.copy')"
        @click="copyToClipboard"
      >
        <svg v-if="!copied" xmlns="http://www.w3.org/2000/svg" class="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
          <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
        </svg>
        <svg v-else xmlns="http://www.w3.org/2000/svg" class="size-3.5 text-success-ink" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      </button>
      <pre class="p-3 bg-secondary/30 border border-border/30 rounded-md overflow-x-auto text-xs font-mono max-h-64 text-foreground whitespace-pre-wrap break-all"><code>{{ formattedJson }}</code></pre>
    </div>
    <span v-else class="text-muted-foreground/50 text-xs">—</span>
  </div>
</template>
