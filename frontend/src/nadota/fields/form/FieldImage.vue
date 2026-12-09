<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import { useVModel } from '@vueuse/core'
import { Button } from '@/modules/nadota/ui/button'
import { ImageIcon, X, Check } from 'lucide-vue-next'
import { useNotify } from '@/modules/nadota/composables/utilities/useNotify'
import type { FieldConfig } from '../../types/FieldConfig'
import { useControlAttrs } from '../../composables/useControlAttrs'

// `id`/`aria-*` de FormControl van al <input type=file>: la etiqueta abre el selector (ver useControlAttrs)
defineOptions({ inheritAttrs: false })
const { rootAttrs, controlAttrs } = useControlAttrs()

/** Valor que borra el archivo guardado (`File::CLEAR_VALUE` en el paquete). */
const FILE_CLEAR_VALUE = 'clear'

interface Props {
  field: FieldConfig
  modelValue?: File | string | null
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: null,
  disabled: false
})

const emit = defineEmits<{
  'update:modelValue': [value: File | string | null]
  blur: []
  focus: []
}>()

const { t } = useI18n()
const toast = useNotify()

const modelValue = useVModel(props, 'modelValue', emit, {
  passive: true,
  defaultValue: null
})

const fileInputRef = ref<HTMLInputElement>()
const selectedFile = ref<File | null>(null)
const previewUrl = ref<string | null>(null)
const isDragging = ref(false)
// El usuario marcó la imagen ya guardada (field.value) para quitar, sin haber
// elegido un reemplazo todavía. Sin esto no había forma de emitir "sin imagen"
// para un campo nullable: currentImagePath sigue viniendo de field.value, así
// que la rama "Current image" se seguía mostrando después de un removeFile().
const currentImageRemoved = ref(false)

const isDisabled = computed(() => {
  return props.disabled || props.field.disabled || props.field.readonly
})

// Get file config from field
const fileConfig = computed(() => props.field.file || {})

const currentImagePath = computed(() => {
  if (typeof props.field.value === 'object' && props.field.value !== null) {
    return (props.field.value as { path?: string }).path || null
  }
  return null
})

const currentImageUrl = computed(() => {
  const value = props.field.value as { url?: string; downloadUrl?: string; path?: string; thumbnails?: { medium?: { url?: string; path?: string } } } | null
  if (!value) return null

  if (value.url) return value.url
  if (value.downloadUrl) return value.downloadUrl
  if (!currentImagePath.value) return null

  const thumbnails = value.thumbnails
  if (thumbnails?.medium) {
    return thumbnails.medium.url || `/storage/${thumbnails.medium.path}`
  }

  if (currentImagePath.value.startsWith('http')) {
    return currentImagePath.value
  }

  return `/storage/${currentImagePath.value}`
})

const acceptedTypes = computed(() => {
  const types = fileConfig.value.accept || props.field.componentProps?.acceptedTypes || ['jpg', 'jpeg', 'png', 'gif', 'webp']
  return types.map((type: string) => `.${type}`).join(',')
})

const maxSize = computed(() => {
  return fileConfig.value.maxSize || props.field.componentProps?.maxSize || 5242880
})

const maxSizeMB = computed(() => {
  return Math.round(maxSize.value / 1048576)
})

const showPreview = computed(() => {
  return fileConfig.value.showPreview !== false && props.field.componentProps?.showPreview !== false
})

const isRounded = computed(() => {
  return props.field.componentProps?.rounded === true
})

const isSquare = computed(() => {
  return props.field.componentProps?.square === true
})

const showCurrent = computed(() => {
  return !!currentImagePath.value && !selectedFile.value && !currentImageRemoved.value
})

const isEmpty = computed(() => !showCurrent.value && !selectedFile.value)

const validateImage = (file: File): Promise<boolean> => {
  return new Promise((resolve) => {
    if (file.size > maxSize.value) {
      toast.error(t('nadota.imageSizeMustBeLessThan', { size: maxSizeMB.value }))
      resolve(false)
      return
    }

    const acceptedTypesArray = fileConfig.value.accept || props.field.componentProps?.acceptedTypes || ['jpg', 'jpeg', 'png', 'gif', 'webp']
    const fileExtension = file.name.split('.').pop()?.toLowerCase()
    if (!fileExtension || !acceptedTypesArray.includes(fileExtension)) {
      toast.error(t('nadota.imageTypeMustBeOneOf', { types: acceptedTypesArray.join(', ') }))
      resolve(false)
      return
    }

    const dimensions = fileConfig.value.dimensions
    if (dimensions) {
      const img = new Image()
      img.onload = () => {
        let valid = true

        if (dimensions.width && img.width > dimensions.width) {
          toast.error(t('nadota.imageWidthMustBeLessThan', { width: dimensions.width }))
          valid = false
        }

        if (dimensions.height && img.height > dimensions.height) {
          toast.error(t('nadota.imageHeightMustBeLessThan', { height: dimensions.height }))
          valid = false
        }

        URL.revokeObjectURL(img.src)
        resolve(valid)
      }

      img.onerror = () => {
        toast.error(t('nadota.failedToValidateImageDimensions'))
        URL.revokeObjectURL(img.src)
        resolve(false)
      }

      img.src = URL.createObjectURL(file)
    } else {
      resolve(true)
    }
  })
}

// Punto de entrada único para el picker y para el drop: así ambos validan igual.
// Si el archivo no pasa la validación se conserva lo que ya había seleccionado
// (soltar un archivo inválido no debe borrarte la imagen que ya elegiste).
const acceptFile = async (file: File): Promise<boolean> => {
  const isValid = await validateImage(file)
  if (!isValid) return false

  currentImageRemoved.value = false
  selectedFile.value = file
  modelValue.value = file

  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value)
  }
  previewUrl.value = URL.createObjectURL(file)

  return true
}

const handleFileSelect = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  const accepted = await acceptFile(file)
  // Limpiar el input deja volver a elegir el mismo archivo tras corregirlo.
  if (!accepted) input.value = ''
}

const isFileDrag = (event: DragEvent) => {
  return Array.from(event.dataTransfer?.types ?? []).includes('Files')
}

const handleDragEnter = (event: DragEvent) => {
  if (!isFileDrag(event)) return
  event.preventDefault()
  if (!isDisabled.value) isDragging.value = true
}

// preventDefault en dragover es lo que habilita el drop. Sin él, el navegador
// se queda con el evento y navega al archivo local, matando la SPA.
const handleDragOver = (event: DragEvent) => {
  if (!isFileDrag(event)) return
  event.preventDefault()
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = isDisabled.value ? 'none' : 'copy'
  }
  if (!isDisabled.value) isDragging.value = true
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
  if (isDisabled.value) return

  const file = event.dataTransfer?.files?.[0]
  if (file) await acceptFile(file)
}

const openFilePicker = () => {
  fileInputRef.value?.click()
}

const removeFile = () => {
  selectedFile.value = null
  modelValue.value = null
  if (fileInputRef.value) {
    fileInputRef.value.value = ''
  }
  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value)
    previewUrl.value = null
  }
}

// Quita la imagen YA GUARDADA (no un archivo recién seleccionado) y oculta la rama "Current image"
// aunque field.value siga teniendo el path viejo (no se actualiza hasta guardar). Manda `clear`, el
// valor que el paquete toma para borrar (`File::CLEAR_VALUE`): un valor vacío no borra, porque es lo
// que sale también cuando se descarta un archivo recién elegido.
const removeCurrentImage = () => {
  currentImageRemoved.value = true
  modelValue.value = FILE_CLEAR_VALUE
}

// Quitar el guardado solo si el backend lo dice (`props.clearable`): un obligatorio no se vacía, y en
// el edit ya no viene `required` (conserva el guardado), así que `required` no sirve para decidirlo.
// nadota 1.3.0 no manda la prop ni entiende `clear`: ahí el botón no haría nada, y no sale.
const canRemoveCurrent = computed(() => !isDisabled.value && props.field.componentProps?.clearable === true)

watch(() => props.field.value, (newValue) => {
  if (!selectedFile.value && newValue === null) {
    modelValue.value = null
  }
}, { immediate: true })

onBeforeUnmount(() => {
  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value)
  }
})
</script>

<template>
  <div
    v-bind="rootAttrs"
    class="space-y-2 rounded-lg"
    :class="{ 'ring-2 ring-primary ring-offset-2': isDragging && !isEmpty }"
    @dragenter="handleDragEnter"
    @dragover="handleDragOver"
    @dragleave="handleDragLeave"
    @drop="handleDrop"
  >
    <input
      v-bind="controlAttrs"
      ref="fileInputRef"
      type="file"
      :accept="acceptedTypes"
      @change="handleFileSelect"
      class="hidden"
      :disabled="isDisabled"
    />

    <!-- Current image -->
    <div v-if="showCurrent" class="space-y-2">
      <div v-if="showPreview && currentImageUrl" class="relative inline-block">
        <img
          :src="currentImageUrl"
          :alt="field.label"
          class="max-w-[200px] max-h-[200px] rounded-lg border object-contain"
          :class="{
            'rounded-full': isRounded,
            'aspect-square object-cover': isSquare
          }"
        />
        <Button
          v-if="canRemoveCurrent"
          type="button"
          size="sm"
          variant="destructive"
          @click="removeCurrentImage"
          class="absolute top-2 right-2"
        >
          <X class="h-4 w-4" />
        </Button>
        <div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            @click="openFilePicker"
            class="my-2"
            :disabled="isDisabled"
          >
            {{ t('nadota.replaceImage') }}
          </Button>
        </div>
      </div>

      <div v-else class="flex items-center gap-2 p-3 border rounded-lg bg-muted/30 overflow-hidden">
        <ImageIcon class="h-6 w-6 text-muted-foreground shrink-0" />
        <div class="flex-1 min-w-0 overflow-hidden">
          <p class="text-sm font-medium truncate">{{ t('nadota.currentImage') }}</p>
          <p class="text-xs text-muted-foreground truncate" :title="currentImagePath ?? undefined">{{ currentImagePath }}</p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          @click="openFilePicker"
          :disabled="isDisabled"
        >
          {{ t('nadota.replace') }}
        </Button>
        <Button
          v-if="canRemoveCurrent"
          type="button"
          size="sm"
          variant="ghost"
          @click="removeCurrentImage"
          class="text-destructive hover:text-destructive"
        >
          <X class="h-4 w-4" />
        </Button>
      </div>
    </div>

    <!-- Selected new image -->
    <div v-else-if="selectedFile" class="space-y-2">
      <div v-if="showPreview && previewUrl" class="relative inline-block">
        <img
          :src="previewUrl"
          :alt="selectedFile.name"
          class="max-w-[200px] max-h-[200px] rounded-lg border object-contain"
          :class="{
            'rounded-full': isRounded,
            'aspect-square object-cover': isSquare
          }"
        />
        <Button
          type="button"
          size="sm"
          variant="destructive"
          @click="removeFile"
          class="absolute top-2 right-2"
        >
          <X class="h-4 w-4" />
        </Button>
      </div>

      <div class="flex items-center gap-2 p-3 border rounded-lg bg-success/10 border-success/30 overflow-hidden">
        <Check class="h-6 w-6 text-success-ink shrink-0" />
        <div class="flex-1 min-w-0 overflow-hidden">
          <p class="text-sm font-medium truncate" :title="selectedFile.name">{{ selectedFile.name }}</p>
          <p class="text-xs text-muted-foreground">{{ t('nadota.readyToUpload') }}</p>
        </div>
        <Button
          v-if="!showPreview"
          type="button"
          size="sm"
          variant="ghost"
          @click="removeFile"
          class="text-destructive hover:text-destructive"
        >
          <X class="h-4 w-4" />
        </Button>
      </div>

      <p class="text-xs text-success-ink">
        {{ t('nadota.imageWillBeUploadedWhenYouSave') }}
      </p>
    </div>

    <!-- No image -->
    <div v-else>
      <div
        @click="!isDisabled && openFilePicker()"
        class="group border-2 border-dashed rounded-lg p-8 text-center transition-all cursor-pointer hover:bg-muted/30 hover:border-primary/50"
        :class="{
          'opacity-50 cursor-not-allowed': isDisabled,
          'border-primary bg-primary/5': isDragging
        }"
      >
        <div
          class="flex items-center justify-center h-14 w-14 mx-auto mb-3 rounded-full transition-colors group-hover:bg-primary/10"
          :class="isDragging ? 'bg-primary/10' : 'bg-muted/50'"
        >
          <ImageIcon
            class="h-6 w-6 transition-colors group-hover:text-primary"
            :class="isDragging ? 'text-primary' : 'text-muted-foreground'"
          />
        </div>
        <p class="text-sm font-medium text-foreground">
          {{ isDragging ? t('nadota.dropImageHere') : t('nadota.clickToUploadImage') }}
        </p>
        <p v-if="!isDragging" class="text-xs text-muted-foreground mt-1">{{ t('nadota.orDragAndDrop') }}</p>
      </div>

      <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground mt-2">
        <span class="inline-flex items-center gap-1">
          <ImageIcon class="h-3 w-3" />
          {{ (fileConfig.accept || ['jpg', 'jpeg', 'png', 'gif', 'webp']).join(', ').toUpperCase() }}
        </span>
        <span v-if="maxSizeMB">
          {{ t('nadota.max') }} {{ maxSizeMB }}MB
        </span>
        <span v-if="fileConfig.dimensions">
          <span v-if="fileConfig.dimensions.width">{{ fileConfig.dimensions.width }}px</span>
          <span v-if="fileConfig.dimensions.width && fileConfig.dimensions.height"> × </span>
          <span v-if="fileConfig.dimensions.height">{{ fileConfig.dimensions.height }}px</span>
        </span>
      </div>
    </div>
  </div>
</template>
