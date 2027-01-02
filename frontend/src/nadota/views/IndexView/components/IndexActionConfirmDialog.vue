<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/modules/nadota/ui/dialog'
import { Button } from '@/modules/nadota/ui/button'
import { AlertCircle } from 'lucide-vue-next'

const { t } = useI18n()

interface Props {
  /**
   * Si el dialog está abierto
   */
  open: boolean

  /**
   * Título del dialog
   */
  title: string

  /**
   * Descripción/mensaje
   */
  description: string

  /**
   * Texto del botón de confirmación
   */
  confirmText?: string

  /**
   * Texto del botón de cancelar
   */
  cancelText?: string

  /**
   * Variante del botón de confirmación
   */
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link'

  /**
   * Si está en loading
   */
  loading?: boolean
}

interface Emits {
  (e: 'confirm'): void
  (e: 'cancel'): void
  (e: 'update:open', value: boolean): void
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'default',
  loading: false
})

const emit = defineEmits<Emits>()

function handleConfirm() {
  // Una ventana, una acción: cerrándose sigue a la vista 200 ms, y ahí ya no confirma nada.
  if (!props.open || props.loading) return
  emit('confirm')
}

function handleCancel() {
  emit('cancel')
  emit('update:open', false)
}
</script>

<template>
  <Dialog :open="open" @update:open="emit('update:open', $event)">
    <DialogContent class="sm:max-w-[425px]">
      <DialogHeader>
        <div class="flex items-start gap-3">
          <div
            v-if="variant === 'destructive'"
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-destructive/10"
          >
            <AlertCircle class="h-5 w-5 text-destructive" />
          </div>

          <div class="flex-1">
            <DialogTitle class="text-foreground">
              {{ title }}
            </DialogTitle>
            <DialogDescription class="mt-2">
              {{ description }}
            </DialogDescription>
          </div>
        </div>
      </DialogHeader>

      <DialogFooter>
        <Button
          variant="ghost"
          :disabled="loading"
          @click="handleCancel"
        >
          {{ cancelText || t('nadota.common.cancel') }}
        </Button>

        <Button
          :variant="variant"
          :disabled="loading || !open"
          @click="handleConfirm"
        >
          {{ confirmText || t('nadota.common.confirm') }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
