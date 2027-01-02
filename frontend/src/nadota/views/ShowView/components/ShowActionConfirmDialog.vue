<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/modules/nadota/ui/alert-dialog'
import { Button } from '@/modules/nadota/ui/button'
import { Loader2 } from 'lucide-vue-next'

const { t } = useI18n()

interface Props {
  /**
   * Si el diálogo está abierto
   */
  open: boolean

  /**
   * Título del diálogo
   */
  title?: string

  /**
   * Descripción del diálogo
   */
  description?: string

  /**
   * Texto del botón de confirmar
   */
  confirmText?: string

  /**
   * Texto del botón de cancelar
   */
  cancelText?: string

  /**
   * Variante del botón de confirmar
   */
  variant?: 'default' | 'destructive'

  /**
   * Si está cargando
   */
  loading?: boolean
}

interface Emits {
  (e: 'update:open', value: boolean): void
  (e: 'confirm'): void
  (e: 'cancel'): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

function handleOpenChange(value: boolean) {
  emit('update:open', value)
  if (!value) {
    emit('cancel')
  }
}

function handleConfirm() {
  // Una ventana, una acción: cerrándose sigue a la vista 200 ms, y ahí ya no confirma nada.
  if (!props.open || props.loading) return
  emit('confirm')
}
</script>

<template>
  <AlertDialog :open="open" @update:open="handleOpenChange">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{{ title || t('nadota.confirmAction') }}</AlertDialogTitle>
        <AlertDialogDescription>
          {{ description || t('nadota.areYouSureContinue') }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel :disabled="loading" @click="emit('cancel')">
          {{ cancelText || t('nadota.common.cancel') }}
        </AlertDialogCancel>
        <Button
          :variant="variant === 'destructive' ? 'destructive' : 'default'"
          :disabled="loading || !open"
          @click="handleConfirm"
        >
          <Loader2 v-if="loading" class="mr-2 h-4 w-4 animate-spin" />
          {{ confirmText || t('nadota.common.confirm') }}
        </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
