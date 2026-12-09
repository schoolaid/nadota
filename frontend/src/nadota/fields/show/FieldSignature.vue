<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle
} from '@/modules/nadota/ui/dialog'
import { Button } from '@/modules/nadota/ui/button'
import { Expand } from 'lucide-vue-next'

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

interface SignatureFieldProps {
  canvasWidth?: number
  canvasHeight?: number
  emptyText?: string | null
}

const props = defineProps<BaseFieldProps>()

const { t } = useI18n()

// Dialog state
const isDialogOpen = ref(false)

// Get the field value
const value = useFieldValue(() => props.field, () => props.item)

/**
 * Get signature props with defaults
 */
const signatureProps = computed((): SignatureFieldProps => {
  const cp = props.field.componentProps || {}
  return {
    canvasWidth: cp.canvasWidth || 400,
    canvasHeight: cp.canvasHeight || 200,
    emptyText: cp.emptyText || null
  }
})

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
function openDialog() {
  isDialogOpen.value = true
}
</script>

<template>
  <div class="field-signature">
    <!-- Signature image -->
    <div
      v-if="hasSignature"
      class="group relative inline-flex items-center rounded-lg border border-border/30 bg-background overflow-hidden max-w-full"
    >
      <img
        :src="signatureUrl!"
        :alt="t(field.label)"
        class="block max-w-full h-auto"
        :style="{
          maxHeight: '80px'
        }"
      />

      <!-- Expand button overlay -->
      <Button
        type="button"
        variant="secondary"
        size="icon"
        class="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
        @click="openDialog"
      >
        <Expand class="h-3 w-3" />
      </Button>
    </div>

    <!-- Empty state -->
    <div v-else class="text-sm text-muted-foreground/50">
      <span v-if="signatureProps.emptyText">{{ signatureProps.emptyText }}</span>
      <span v-else>—</span>
    </div>

    <!-- Expand Dialog -->
    <Dialog v-model:open="isDialogOpen">
      <DialogContent class="sm:max-w-lg">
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
