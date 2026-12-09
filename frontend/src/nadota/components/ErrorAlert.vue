<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { AlertCircle } from 'lucide-vue-next'
import RefreshButton from './RefreshButton.vue'

/**
 * Props del componente ErrorAlert
 */
interface Props {
  /**
   * Objeto de error con mensaje
   */
  error?: Error | { message: string } | null

  /**
   * Función para reintentar la operación
   */
  onRetry?: () => void

  /**
   * Título del error (opcional)
   * @default "Error al cargar"
   */
  title?: string

  /**
   * Mensaje por defecto si error.message no existe
   * @default "Ocurrió un error al cargar los datos"
   */
  defaultMessage?: string

  /**
   * Mostrar botón de reintentar
   * @default true
   */
  showRetry?: boolean

  /**
   * Estado de loading del botón de reintentar
   * @default false
   */
  retryLoading?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  title: 'nadota.errorLoading',
  defaultMessage: 'nadota.errorLoadingData',
  showRetry: true,
  retryLoading: false,
})

const { t } = useI18n()

const displayMessage = computed(() => {
  if (props.error?.message) {
    return props.error.message
  }
  return t(props.defaultMessage)
})

const displayTitle = computed(() => t(props.title))
</script>

<template>
  <div class="flex items-center justify-center p-8">
    <div class="text-center space-y-3 max-w-md">
      <!-- Icono de error -->
      <div class="flex justify-center">
        <div class="p-3 bg-destructive/10 rounded-full">
          <AlertCircle class="h-12 w-12 text-destructive" />
        </div>
      </div>

      <!-- Contenido del error -->
      <div>
        <h3 class="font-semibold text-lg">{{ displayTitle }}</h3>
        <p class="text-sm text-muted-foreground mt-1">
          {{ displayMessage }}
        </p>
      </div>

      <!-- Botón de reintentar -->
      <RefreshButton
        v-if="showRetry && onRetry"
        @click="onRetry"
        :loading="retryLoading"
        :text="t('nadota.retry')"
        variant="default"
        size="sm"
      />

      <!-- Slot para acciones personalizadas -->
      <slot name="actions" :error="error" :retry="onRetry"></slot>
    </div>
  </div>
</template>
