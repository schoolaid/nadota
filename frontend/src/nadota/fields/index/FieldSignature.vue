<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { computed, ref } from 'vue'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle
} from '@/modules/nadota/ui/dialog'
import { FileSignature, Expand } from 'lucide-vue-next'

/**
 * Signature value formats
 */
interface SignatureValueBase64 {
  type: 'base64'
  data: string
  dataUrl: string
}

interface SignatureValueFile {
  type: 'file'
  path: string
  url: string
}

type SignatureValue = SignatureValueBase64 | SignatureValueFile | string | null

const props = defineProps<BaseFieldProps>()

// La etiqueta llega como clave: el alt de la imagen va traducido (antes se leía la clave)
const { t } = useI18n()

// Dialog state
const isDialogOpen = ref(false)

// Get the field value
const value = useFieldValue(() => props.field, () => props.item)

/**
 * Get the signature URL for display
 */
const signatureUrl = computed((): string | null => {
  const v = value.value as SignatureValue
  if (!v) return null

  // String value (data URL)
  if (typeof v === 'string') {
    if (v.startsWith('data:')) return v
    // Could be a direct URL
    if (v.startsWith('http')) return v
    return null
  }

  // Object value
  if (v.type === 'base64') {
    return v.dataUrl || v.data
  }
  if (v.type === 'file') {
    return v.url
  }

  return null
})

/**
 * Check if signature exists
 */
const hasSignature = computed(() => !!signatureUrl.value)

/**
 * Open expand dialog
 */
function openDialog(e: Event) {
  e.stopPropagation()
  isDialogOpen.value = true
}
</script>

<template>
  <div class="field-signature-index flex items-center">
    <!-- Signature thumbnail -->
    <div
      v-if="hasSignature"
      class="group relative inline-flex items-center justify-center rounded border border-border/30 bg-background overflow-hidden cursor-pointer"
      style="width: 48px; height: 24px;"
      @click="openDialog"
    >
      <img
        :src="signatureUrl!"
        :alt="t(field.label)"
        class="max-w-full max-h-full object-contain"
      />

      <!-- Expand icon overlay -->
      <div class="absolute inset-0 bg-background/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
        <Expand class="h-3 w-3 text-foreground" />
      </div>
    </div>

    <!-- Empty state - icon indicator -->
    <div v-else class="flex items-center gap-1.5 text-muted-foreground/40">
      <FileSignature class="h-4 w-4" />
      <span class="text-xs">—</span>
    </div>

    <!-- Expand Dialog -->
    <Dialog v-model:open="isDialogOpen">
      <DialogContent class="sm:max-w-lg" @click.stop>
        <DialogHeader>
          <DialogTitle>{{ $t(field.label) }}</DialogTitle>
        </DialogHeader>

        <div class="flex items-center justify-center p-4">
          <div class="rounded-lg border border-border bg-background overflow-hidden">
            <img
              v-if="signatureUrl"
              :src="signatureUrl"
              :alt="t(field.label)"
              class="max-w-full h-auto"
              :style="{
                maxHeight: '400px'
              }"
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  </div>
</template>
