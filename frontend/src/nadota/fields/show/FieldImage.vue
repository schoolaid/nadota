<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { BaseFieldProps } from '../../interfaces/FieldProps'
import { useFieldValue } from '../../composables/useFieldValue'
import { ImageOff, ZoomIn, Loader2, Upload } from 'lucide-vue-next'
import {
  Dialog,
  DialogContent,
  DialogTrigger,
} from '@/modules/nadota/ui/dialog'
import { useNotify } from '@/modules/nadota/composables/utilities/useNotify'
import { handleApiError } from '../../utils/errorHandler'
import { ApiResourceRepository } from '@/modules/resources/infrastructure/ApiResourceRepository'

interface Props extends BaseFieldProps {
  /** Recurso e id del registro mostrado; los inyecta ShowField desde ShowView. */
  parentResource?: string
  parentId?: string | number
  /** refetch() del show, para reflejar la imagen nueva. */
  onRefresh?: () => void
}

const props = defineProps<Props>()

const { t } = useI18n()
const toast = useNotify()

const value = useFieldValue(() => props.field, () => props.item)
const showPreview = ref(false)
const fileInputRef = ref<HTMLInputElement>()
const isDragging = ref(false)
const isUploading = ref(false)

interface ImageData {
  url: string
  alt?: string
  thumbnails?: string
}

const imageData = computed<ImageData | null>(() => {
  if (!value.value) return null

  if (typeof value.value === 'object' && (value.value as any).url) {
    return {
      url: (value.value as any).url,
      alt: (value.value as any).alt || props.field.label,
      // El paquete manda `thumbnails` como lista de tamaños (casi siempre `[]`): solo sirve si es una URL.
      thumbnails: typeof (value.value as any).thumbnails === 'string' ? (value.value as any).thumbnails : undefined
    }
  }

  if (typeof value.value === 'string') {
    return {
      url: value.value,
      alt: props.field.label
    }
  }

  return null
})

const previewSize = computed(() => {
  return props.field.file?.previewSize || 'md'
})

const sizeClasses = computed(() => {
  const sizes = {
    sm: 'h-16 w-16',
    md: 'h-24 w-24',
    lg: 'h-32 w-32'
  }
  return sizes[previewSize.value] || sizes.md
})

// A diferencia del field de formulario, acá no hay submit que espere: soltar una
// imagen la sube y la guarda de inmediato. Eso exige saber a qué registro pegarle,
// así que sin resource/id el campo se queda como estaba (solo lectura).
const canUpload = computed(() => {
  if (!props.parentResource || props.parentId === undefined || props.parentId === null) return false
  const permissions = (props.item as { permissions?: { update?: boolean } } | null)?.permissions
  // El backend manda permissions.update solo en algunos recursos; se bloquea
  // únicamente cuando lo niega explícitamente (igual valida del lado del server).
  return permissions?.update !== false
})

const acceptedTypes = computed(() => {
  return props.field.file?.accept || ['jpg', 'jpeg', 'png', 'gif', 'webp']
})

const acceptAttr = computed(() => acceptedTypes.value.map((type: string) => `.${type}`).join(','))

const maxSize = computed(() => props.field.file?.maxSize || 5242880)

const validateImage = (file: File): boolean => {
  if (file.size > maxSize.value) {
    toast.error(t('nadota.imageSizeMustBeLessThan', { size: Math.round(maxSize.value / 1048576) }))
    return false
  }

  const extension = file.name.split('.').pop()?.toLowerCase()
  if (!extension || !acceptedTypes.value.includes(extension)) {
    toast.error(t('nadota.imageTypeMustBeOneOf', { types: acceptedTypes.value.join(', ') }))
    return false
  }

  return true
}

const uploadFile = async (file: File) => {
  if (!canUpload.value || isUploading.value) return
  if (!validateImage(file)) return

  isUploading.value = true
  try {
    const formData = new FormData()
    formData.append(props.field.key, file)
    await ApiResourceRepository.update(props.parentResource!, props.parentId!, formData)
    toast.success(t('nadota.imageUpdated'))
    props.onRefresh?.()
  } catch (error) {
    handleApiError(error as Error)
  } finally {
    isUploading.value = false
  }
}

const openFilePicker = () => {
  if (!canUpload.value || isUploading.value) return
  fileInputRef.value?.click()
}

const handleFileSelect = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  // Se limpia siempre: tras subir, volver a elegir el mismo archivo debe disparar change.
  input.value = ''
  if (file) await uploadFile(file)
}

const isFileDrag = (event: DragEvent) => {
  return Array.from(event.dataTransfer?.types ?? []).includes('Files')
}

const handleDragEnter = (event: DragEvent) => {
  if (!isFileDrag(event)) return
  event.preventDefault()
  if (canUpload.value && !isUploading.value) isDragging.value = true
}

// preventDefault en dragover es lo que habilita el drop. Sin él, el navegador
// se queda con el evento y navega al archivo local, matando la SPA.
const handleDragOver = (event: DragEvent) => {
  if (!isFileDrag(event)) return
  event.preventDefault()
  const allowed = canUpload.value && !isUploading.value
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = allowed ? 'copy' : 'none'
  }
  if (allowed) isDragging.value = true
}

// dragleave también dispara al pasar sobre los hijos: sin este chequeo el
// resaltado parpadea mientras se arrastra dentro de la zona.
const handleDragLeave = (event: DragEvent) => {
  const related = event.relatedTarget as Node | null
  if (related && (event.currentTarget as HTMLElement).contains(related)) return
  isDragging.value = false
}

const handleDrop = async (event: DragEvent) => {
  event.preventDefault()
  isDragging.value = false
  if (!canUpload.value || isUploading.value) return

  const file = event.dataTransfer?.files?.[0]
  if (file) await uploadFile(file)
}
</script>

<template>
  <div
    class="min-w-0"
    @dragenter="handleDragEnter"
    @dragover="handleDragOver"
    @dragleave="handleDragLeave"
    @drop="handleDrop"
  >
    <input
      v-if="canUpload"
      ref="fileInputRef"
      type="file"
      :accept="acceptAttr"
      class="hidden"
      @change="handleFileSelect"
    />

    <div v-if="imageData" class="relative group">
      <Dialog v-model:open="showPreview">
        <DialogTrigger as-child>
          <button
            type="button"
            class="relative rounded-md border border-border/30 bg-secondary/20 overflow-hidden cursor-pointer group"
            :class="[sizeClasses, isDragging && 'ring-2 ring-primary ring-offset-2']"
          >
            <img
              :src="imageData.thumbnails || imageData.url"
              :alt="imageData.alt"
              class="h-full w-full object-cover"
              loading="lazy"
            />
            <div
              v-if="isUploading"
              class="absolute inset-0 bg-black/50 flex items-center justify-center"
            >
              <Loader2 class="h-5 w-5 text-white animate-spin" />
            </div>
            <div
              v-else-if="isDragging"
              class="absolute inset-0 bg-primary/60 flex items-center justify-center"
            >
              <Upload class="h-5 w-5 text-white" />
            </div>
            <div
              v-else
              class="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
            >
              <ZoomIn class="h-5 w-5 text-white" />
            </div>
          </button>
        </DialogTrigger>
        <DialogContent class="max-w-3xl p-0 overflow-hidden border-border/30">
          <img
            :src="imageData.url"
            :alt="imageData.alt"
            class="w-full h-auto max-h-[calc(100dvh-3rem)] object-contain"
          />
        </DialogContent>
      </Dialog>

      <!-- Reemplazar con teclado/click: soltar no es alcanzable sin mouse. -->
      <button
        v-if="canUpload"
        type="button"
        class="mt-1 text-[11px] text-muted-foreground hover:text-primary transition-colors disabled:opacity-50"
        :disabled="isUploading"
        @click="openFilePicker"
      >
        {{ isUploading ? t('nadota.uploading') : t('nadota.replaceImage') }}
      </button>
    </div>

    <!-- Sin imagen: con permiso de edición se vuelve zona de carga -->
    <button
      v-else-if="canUpload"
      type="button"
      class="flex items-center gap-1.5 rounded-md border border-dashed px-2 py-1.5 text-xs transition-colors"
      :class="isDragging
        ? 'border-primary bg-primary/5 text-primary'
        : 'border-border/60 text-muted-foreground/70 hover:border-primary/50 hover:text-primary'"
      :disabled="isUploading"
      @click="openFilePicker"
    >
      <Loader2 v-if="isUploading" class="h-3.5 w-3.5 animate-spin" />
      <Upload v-else class="h-3.5 w-3.5" />
      <span>
        {{ isUploading ? t('nadota.uploading') : isDragging ? t('nadota.dropImageHere') : t('nadota.clickToUploadImage') }}
      </span>
    </button>

    <div v-else class="flex items-center gap-1.5 text-muted-foreground/50 text-xs">
      <ImageOff class="h-3.5 w-3.5" />
      <span>—</span>
    </div>
  </div>
</template>
