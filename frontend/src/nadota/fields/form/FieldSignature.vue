<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import SignaturePad from 'signature_pad'
import type { FieldConfig } from '../../types/FieldConfig'
import { Button } from '@/modules/nadota/ui/button'
import { Eraser, Undo2 } from 'lucide-vue-next'

/**
 * Signature field props from componentProps
 */
interface SignatureFieldProps {
  storageMode?: 'base64' | 'disk'
  format?: 'png' | 'jpeg' | 'webp' | 'svg'
  quality?: number
  canvasWidth?: number
  canvasHeight?: number
  penColor?: string
  penWidth?: number
  backgroundColor?: string | null
  clearable?: boolean
  emptyText?: string | null
  allowTypedSignature?: boolean
  typedFont?: string
}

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

type SignatureValue = SignatureValueBase64 | SignatureValueFile | null

interface Props {
  field: FieldConfig & { componentProps?: SignatureFieldProps }
  modelValue?: string | SignatureValue | null
  placeholder?: string
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: null,
  disabled: false
})

const emit = defineEmits<{
  'update:modelValue': [value: string | null]
  blur: []
  focus: []
}>()

const { t } = useI18n()

// Refs
const canvasRef = ref<HTMLCanvasElement | null>(null)
const containerRef = ref<HTMLDivElement | null>(null)
let signaturePad: SignaturePad | null = null

// State
const isEmpty = ref(true)
const isInitialized = ref(false)

/**
 * Get signature props with defaults
 */
const signatureProps = computed((): Required<SignatureFieldProps> => {
  const cp = props.field.componentProps || {}
  return {
    storageMode: cp.storageMode || 'base64',
    format: cp.format || 'png',
    quality: cp.quality || 90,
    canvasWidth: cp.canvasWidth || 400,
    canvasHeight: cp.canvasHeight || 200,
    penColor: cp.penColor || '#000000',
    penWidth: cp.penWidth || 2,
    backgroundColor: cp.backgroundColor ?? null,
    clearable: cp.clearable !== false,
    emptyText: cp.emptyText || null,
    allowTypedSignature: cp.allowTypedSignature || false,
    typedFont: cp.typedFont || 'cursive'
  }
})

/**
 * Check if field is disabled/readonly
 */
const isDisabled = computed(() => {
  return props.disabled || props.field.disabled || props.field.readonly
})

/**
 * Get the existing signature URL for display
 */
const existingSignatureUrl = computed((): string | null => {
  const value = props.modelValue
  if (!value) return null

  // String value (data URL)
  if (typeof value === 'string') {
    if (value.startsWith('data:')) return value
    return null
  }

  // Object value
  if (value.type === 'base64') {
    return value.dataUrl || value.data
  }
  if (value.type === 'file') {
    return value.url
  }

  return null
})

/**
 * Get MIME type from format
 */
function getMimeType(): string {
  const format = signatureProps.value.format
  switch (format) {
    case 'jpeg': return 'image/jpeg'
    case 'webp': return 'image/webp'
    case 'svg': return 'image/svg+xml'
    default: return 'image/png'
  }
}

/**
 * Initialize SignaturePad
 */
function initSignaturePad() {
  if (!canvasRef.value || isDisabled.value) return

  const canvas = canvasRef.value
  const sp = signatureProps.value

  // Set canvas size
  canvas.width = sp.canvasWidth
  canvas.height = sp.canvasHeight

  // Create SignaturePad instance
  signaturePad = new SignaturePad(canvas, {
    penColor: sp.penColor,
    minWidth: sp.penWidth * 0.5,
    maxWidth: sp.penWidth * 1.5,
    backgroundColor: sp.backgroundColor || 'rgba(0,0,0,0)'
  })

  // Listen for changes
  signaturePad.addEventListener('endStroke', handleStrokeEnd)
  signaturePad.addEventListener('beginStroke', handleStrokeBegin)

  // Load existing signature if any
  if (existingSignatureUrl.value) {
    loadExistingSignature()
  }

  isInitialized.value = true
  updateIsEmpty()
}

/**
 * Load existing signature into canvas
 */
async function loadExistingSignature() {
  if (!signaturePad || !existingSignatureUrl.value) return

  try {
    // Create image and load
    const img = new Image()
    img.crossOrigin = 'anonymous'

    await new Promise<void>((resolve, reject) => {
      img.onload = () => {
        if (!signaturePad || !canvasRef.value) {
          resolve()
          return
        }

        const canvas = canvasRef.value
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve()
          return
        }

        // Clear and draw background
        const sp = signatureProps.value
        if (sp.backgroundColor) {
          ctx.fillStyle = sp.backgroundColor
          ctx.fillRect(0, 0, canvas.width, canvas.height)
        } else {
          ctx.clearRect(0, 0, canvas.width, canvas.height)
        }

        // Draw image centered
        const scale = Math.min(
          canvas.width / img.width,
          canvas.height / img.height
        )
        const x = (canvas.width - img.width * scale) / 2
        const y = (canvas.height - img.height * scale) / 2
        ctx.drawImage(img, x, y, img.width * scale, img.height * scale)

        // Save to SignaturePad data
        signaturePad.fromDataURL(canvas.toDataURL())
        isEmpty.value = false
        resolve()
      }
      img.onerror = () => reject(new Error('Failed to load signature'))
      img.src = existingSignatureUrl.value!
    })
  } catch (error) {
    console.warn('[FieldSignature] Failed to load existing signature:', error)
  }
}

/**
 * Handle stroke begin
 */
function handleStrokeBegin() {
  emit('focus')
}

/**
 * Handle stroke end
 */
function handleStrokeEnd() {
  updateIsEmpty()
  emitValue()
  emit('blur')
}

/**
 * Update isEmpty state
 */
function updateIsEmpty() {
  if (!signaturePad) {
    isEmpty.value = true
    return
  }
  isEmpty.value = signaturePad.isEmpty()
}

/**
 * Emit the current signature value
 */
function emitValue() {
  if (!signaturePad) {
    emit('update:modelValue', null)
    return
  }

  if (signaturePad.isEmpty()) {
    emit('update:modelValue', null)
    return
  }

  const sp = signatureProps.value
  const mimeType = getMimeType()

  // Get data URL
  let dataUrl: string
  if (sp.format === 'svg') {
    dataUrl = signaturePad.toSVG()
  } else {
    const quality = ['jpeg', 'webp'].includes(sp.format) ? sp.quality / 100 : undefined
    dataUrl = signaturePad.toDataURL(mimeType, quality)
  }

  emit('update:modelValue', dataUrl)
}

/**
 * Clear the signature
 */
function clearSignature() {
  if (!signaturePad || isDisabled.value) return

  signaturePad.clear()

  // Apply background color if set
  const sp = signatureProps.value
  if (sp.backgroundColor && canvasRef.value) {
    const ctx = canvasRef.value.getContext('2d')
    if (ctx) {
      ctx.fillStyle = sp.backgroundColor
      ctx.fillRect(0, 0, canvasRef.value.width, canvasRef.value.height)
    }
  }

  isEmpty.value = true
  emit('update:modelValue', null)
}

/**
 * Undo last stroke
 */
function undoLastStroke() {
  if (!signaturePad || isDisabled.value) return

  const data = signaturePad.toData()
  if (data.length > 0) {
    data.pop()
    signaturePad.fromData(data)
    updateIsEmpty()
    emitValue()
  }
}

/**
 * Cleanup on unmount
 */
onUnmounted(() => {
  if (signaturePad) {
    signaturePad.off()
    signaturePad = null
  }
})

/**
 * Initialize on mount
 */
onMounted(() => {
  nextTick(() => {
    initSignaturePad()
  })
})

/**
 * Watch for disabled changes. Si el campo arrancó disabled, initSignaturePad()
 * nunca corrió (bail temprano) y signaturePad sigue null — inicializarlo acá
 * la primera vez que deja de estar disabled, si no el canvas queda inerte
 * para siempre aunque los estilos ya lo muestren como habilitado.
 */
watch(isDisabled, async (disabled) => {
  if (disabled) {
    signaturePad?.off()
    return
  }

  if (signaturePad) {
    signaturePad.on()
    return
  }

  await nextTick()
  initSignaturePad()
})
</script>

<template>
  <div ref="containerRef" class="field-signature w-full">
    <!-- Canvas container -->
    <div
      class="relative rounded-lg border bg-background overflow-hidden"
      :class="[
        isDisabled ? 'opacity-60 cursor-not-allowed' : 'border-input',
        isEmpty && !isDisabled ? 'border-dashed' : ''
      ]"
      :style="{
        width: `${signatureProps.canvasWidth}px`,
        maxWidth: '100%'
      }"
    >
      <!-- Canvas -->
      <canvas
        ref="canvasRef"
        class="touch-none"
        :class="[isDisabled ? 'pointer-events-none' : 'cursor-crosshair']"
        :style="{
          width: `${signatureProps.canvasWidth}px`,
          height: `${signatureProps.canvasHeight}px`,
          maxWidth: '100%'
        }"
      />

      <!-- Empty state overlay -->
      <div
        v-if="isEmpty && !isDisabled && signatureProps.emptyText"
        class="absolute inset-0 flex items-center justify-center pointer-events-none"
      >
        <span class="text-sm text-muted-foreground/50">
          {{ signatureProps.emptyText }}
        </span>
      </div>

      <!-- Actions -->
      <div
        v-if="!isDisabled && signatureProps.clearable"
        class="absolute top-2 right-2 flex gap-1"
      >
        <Button
          type="button"
          variant="ghost"
          size="icon"
          class="h-7 w-7 bg-background/80 hover:bg-background"
          :disabled="isEmpty"
          @click="undoLastStroke"
        >
          <Undo2 class="h-3.5 w-3.5" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          class="h-7 w-7 bg-background/80 hover:bg-background"
          :disabled="isEmpty"
          @click="clearSignature"
        >
          <Eraser class="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>

    <!-- Readonly/disabled preview -->
    <div
      v-if="isDisabled && existingSignatureUrl"
      class="mt-2"
    >
      <img
        :src="existingSignatureUrl"
        :alt="field.label"
        class="max-w-full h-auto rounded border border-border/30"
        :style="{
          maxHeight: `${signatureProps.canvasHeight}px`
        }"
      />
    </div>
  </div>
</template>
