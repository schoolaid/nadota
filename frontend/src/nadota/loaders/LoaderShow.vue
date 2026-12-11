<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

interface Props {
  /**
   * Si está cargando (muestra el loader)
   */
  loading?: boolean

  /**
   * Mensaje de carga personalizado
   */
  message?: string

  /**
   * Tamaño del spinner
   * @default 'md'
   */
  size?: 'sm' | 'md' | 'lg'
}

withDefaults(defineProps<Props>(), {
  loading: false,
  message:  'loading',
  size: 'md',
})

const spinnerSizes = {
  sm: 'h-6 w-6',
  md: 'h-8 w-8',
  lg: 'h-12 w-12',
}
</script>

<template>
  <Transition name="fade">
    <div
      v-if="loading"
      class="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center"
    >
      <div class="text-center space-y-4">
        <!-- Spinner -->
        <div class="flex justify-center">
          <div
            :class="[
              spinnerSizes[size],
              'animate-spin rounded-full border-4 border-solid border-primary border-r-transparent',
            ]"
          ></div>
        </div>

        <!-- Message -->
        <div>
          <p class="text-sm font-medium text-foreground">{{ message }}</p>
          <p class="text-xs text-muted-foreground mt-1">{{ $t('nadota.pleaseWait') }}</p>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
