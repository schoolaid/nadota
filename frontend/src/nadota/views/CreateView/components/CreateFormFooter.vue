<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Loader2 } from 'lucide-vue-next'
import { Button } from '@/modules/nadota/ui/button'
import { cn } from '@/modules/nadota/utils/cn'
import type { FormFooterConfig } from '../../../types/CreateViewConfig'

const props = withDefaults(defineProps<{
  /**
   * Configuración del footer
   */
  config?: FormFooterConfig

  /**
   * Si el formulario está cargando
   */
  loading?: boolean

  /**
   * Si el formulario es válido
   */
  isValid?: boolean

  /**
   * Si el formulario ha sido modificado
   */
  isDirty?: boolean

  /**
   * Texto del botón submit (alternativa a config)
   */
  submitText?: string

  /**
   * Texto del botón cancelar
   */
  cancelText?: string

  /**
   * Si se muestra el botón cancelar
   */
  showCancel?: boolean

  /**
   * Si se muestra el botón reset
   */
  showReset?: boolean

  /**
   * Texto del botón reset
   */
  resetText?: string

  /**
   * Alineación de los botones
   */
  align?: 'left' | 'center' | 'right'

  /**
   * Si el footer es sticky
   */
  sticky?: boolean

  /**
   * Clase CSS adicional
   */
  class?: string
}>(), {
  loading: false,
  isValid: true,
  isDirty: false,
  showCancel: true,
  showReset: false,
  align: 'right',
  sticky: false
})

const emit = defineEmits<{
  submit: []
  cancel: []
  reset: []
}>()

const { t } = useI18n()

// Computed props (priorizan config sobre props directos)
const buttonSubmitText = computed(() => {
  const text = props.config?.submitText ?? props.submitText ?? 'create'
  return t(text)
})

const buttonCancelText = computed(() => {
  const text = props.config?.cancelText ?? props.cancelText ?? 'cancel'
  return t(text)
})

const buttonResetText = computed(() => {
  const text = props.config?.resetText ?? props.resetText ?? 'reset'
  return t(text)
})

const showCancelButton = computed(() => {
  return props.config?.showCancel ?? props.showCancel
})

const showResetButton = computed(() => {
  return props.config?.showReset ?? props.showReset
})

const alignment = computed(() => {
  const align = props.config?.align ?? props.align
  return {
    left: 'justify-start',
    center: 'justify-center',
    right: 'justify-end'
  }[align]
})

const isSticky = computed(() => {
  return props.config?.sticky ?? props.sticky
})

// Si el botón submit está deshabilitado
const isSubmitDisabled = computed(() => {
  return props.loading || !props.isValid
})
</script>

<template>
  <div
    :class="cn(
      'flex items-center gap-3 pt-4',
      alignment,
      isSticky && 'sticky bottom-0 bg-background py-4 border-t',
      props.class
    )"
  >
    <!-- Reset button -->
    <Button
      v-if="showResetButton"
      type="button"
      variant="ghost"
      size="sm"
      :disabled="loading || !isDirty"
      @click="emit('reset')"
    >
      {{ buttonResetText }}
    </Button>

    <!-- Cancel button -->
    <Button
      v-if="showCancelButton"
      type="button"
      variant="outline"
      size="sm"
      :disabled="loading"
      @click="emit('cancel')"
    >
      {{ buttonCancelText }}
    </Button>

    <!-- Submit button -->
    <Button
      type="submit"
      size="sm"
      :disabled="isSubmitDisabled"
      @click="emit('submit')"
    >
      <Loader2 v-if="loading" class="h-4 w-4 mr-2 animate-spin" />
      {{ buttonSubmitText }}
    </Button>
  </div>
</template>
