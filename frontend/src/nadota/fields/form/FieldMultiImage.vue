<script setup lang="ts">
import { ref, computed, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import { useVModel } from '@vueuse/core'
import { Button } from '@/modules/nadota/ui/button'
import { ImageIcon, X, Check } from 'lucide-vue-next'
import { useNotify } from '@/modules/nadota/composables/utilities/useNotify'
import type { FieldConfig } from '../../types/FieldConfig'
import { useControlAttrs } from '../../composables/useControlAttrs'
import { multiImageItems } from '../../utils/multiImageItems'

/**
 * Varias imágenes en un campo (`MultiImage` del paquete PHP). El paquete es de solo agregar (v1):
 * las guardadas se muestran y no se quitan desde aquí; las nuevas se suman al guardar. El form manda
 * solo los archivos nuevos (ver `multiImageSubmitValue`).
 */

// `id`/`aria-*` de FormControl van al <input type=file>, no al div (ver useControlAttrs)
defineOptions({ inheritAttrs: false })
const { rootAttrs, controlAttrs } = useControlAttrs()

interface Props {
  field: FieldConfig
  modelValue?: unknown
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: undefined,
  disabled: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: File[] | null]
  blur: []
  focus: []
}>()

const { t } = useI18n()
const toast = useNotify()

const modelValue = useVModel(props, 'modelValue', emit, {
  passive: true,
  defaultValue: null,
})

const fileInputRef = ref<HTMLInputElement>()
const selectedFiles = ref<File[]>([])
// Un object URL por archivo seleccionado, en paralelo a selectedFiles.
const previewUrls = ref<string[]>([])
const isDragging = ref(false)

const isDisabled = computed(() => props.disabled || props.field.disabled || props.field.readonly)

const savedImages = computed(() => multiImageItems(props.field.value, props.field.label))

const fieldProps = computed(() => props.field.componentProps ?? {})

const acceptedTypes = computed<string[]>(() => {
  const types = fieldProps.value.acceptedTypes
  return Array.isArray(types) && types.length ? (types as string[]) : ['jpg', 'jpeg', 'png', 'webp']
})

const acceptAttr = computed(() => acceptedTypes.value.map((type) => `.${type}`).join(','))

const maxSize = computed(() => Number(fieldProps.value.maxSize) || 5 * 1024 * 1024)
const maxSizeMB = computed(() => Math.round(maxSize.value / (1024 * 1024)))
const maxFiles = computed(() => Number(fieldProps.value.maxFiles) || 5)

const totalCount = computed(() => savedImages.value.length + selectedFiles.value.length)

const validateFile = (file: File): boolean => {
  if (file.size > maxSize.value) {
    toast.error(t('nadota.imageSizeMustBeLessThan', { size: maxSizeMB.value }))
    return false
  }

  const extension = file.name.split('.').pop()?.toLowerCase()
  if (!extension || !acceptedTypes.value.includes(extension)) {
    toast.error(t('nadota.imageTypeMustBeOneOf', { types: acceptedTypes.value.join(', ') }))
    return false
  }

  return true
}

const syncModel = () => {
  modelValue.value = selectedFiles.value.length ? [...selectedFiles.value] : null
}

const addFiles = (files: FileList | File[]) => {
  for (const file of Array.from(files)) {
    if (totalCount.value >= maxFiles.value) {
      toast.error(t('nadota.maxFilesReached', { max: maxFiles.value }))
      break
    }
    if (!validateFile(file)) continue

    selectedFiles.value.push(file)
    previewUrls.value.push(URL.createObjectURL(file))
  }

  syncModel()
}

const handleFileSelect = (event: Event) => {
  const input = event.target as HTMLInputElement
  if (input.files?.length) addFiles(input.files)
  // Limpiar el input deja volver a elegir el mismo archivo.
  input.value = ''
}

const isFileDrag = (event: DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes('Files')

// preventDefault en dragover es lo que habilita el drop. Sin él, el navegador se queda con el
// evento y navega al archivo local, matando la SPA.
const handleDragOver = (event: DragEvent) => {
  if (!isFileDrag(event)) return
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = isDisabled.value ? 'none' : 'copy'
  if (!isDisabled.value) isDragging.value = true
}

// dragleave también dispara al pasar sobre los hijos: sin este chequeo el resaltado parpadea.
const handleDragLeave = (event: DragEvent) => {
  const related = event.relatedTarget as Node | null
  if (related && (event.currentTarget as HTMLElement).contains(related)) return
  isDragging.value = false
}

const handleDrop = (event: DragEvent) => {
  event.preventDefault()
  isDragging.value = false
  if (isDisabled.value) return
  if (event.dataTransfer?.files?.length) addFiles(event.dataTransfer.files)
}

const removeSelected = (index: number) => {
  const url = previewUrls.value[index]
  if (url) URL.revokeObjectURL(url)
  selectedFiles.value.splice(index, 1)
  previewUrls.value.splice(index, 1)
  syncModel()
}

const openFilePicker = () => {
  if (!isDisabled.value) fileInputRef.value?.click()
}

onBeforeUnmount(() => {
  previewUrls.value.forEach((url) => URL.revokeObjectURL(url))
})
</script>

<template>
  <div v-bind="rootAttrs" class="space-y-3">
    <input
      v-bind="controlAttrs"
      ref="fileInputRef"
      type="file"
      multiple
      :accept="acceptAttr"
      class="hidden"
      :disabled="isDisabled"
      @change="handleFileSelect"
    />

    <!-- Imágenes ya guardadas (solo lectura: el paquete es de solo agregar) -->
    <div v-if="savedImages.length" class="flex flex-wrap gap-2">
      <div
        v-for="(saved, index) in savedImages"
        :key="`${saved.url}-${index}`"
        class="relative h-20 w-20 overflow-hidden rounded-md border border-border/40 bg-muted/30"
      >
        <img :src="saved.url" :alt="saved.alt" class="h-full w-full object-cover" loading="lazy" />
      </div>
    </div>

    <!-- Nuevas seleccionadas (pendientes de subir) -->
    <div v-if="selectedFiles.length" class="flex flex-wrap gap-2">
      <div
        v-for="(file, index) in selectedFiles"
        :key="`${file.name}-${index}`"
        class="relative h-20 w-20 overflow-hidden rounded-md border border-success/40"
      >
        <img :src="previewUrls[index]" :alt="file.name" class="h-full w-full object-cover" />
        <Button
          v-if="!isDisabled"
          type="button"
          size="sm"
          variant="destructive"
          class="absolute right-1 top-1 h-5 w-5 p-0"
          :aria-label="t('nadota.common.removeItem', { label: file.name })"
          @click="removeSelected(index)"
        >
          <X class="h-3 w-3" />
        </Button>
      </div>
    </div>

    <div v-if="selectedFiles.length" class="flex items-center gap-2 text-xs text-success-ink">
      <Check class="h-3.5 w-3.5" />
      {{ t('nadota.imagesSelected', { count: selectedFiles.length }) }}
    </div>

    <!-- Zona para elegir o soltar -->
    <button
      v-if="totalCount < maxFiles"
      type="button"
      class="group w-full cursor-pointer rounded-lg border-2 border-dashed p-6 text-center transition-all hover:border-primary/50 hover:bg-muted/30"
      :class="{
        'cursor-not-allowed opacity-50': isDisabled,
        'border-primary bg-primary/5': isDragging,
      }"
      :disabled="isDisabled"
      @click="openFilePicker"
      @dragenter="handleDragOver"
      @dragover="handleDragOver"
      @dragleave="handleDragLeave"
      @drop="handleDrop"
    >
      <span
        class="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-muted/50 transition-colors group-hover:bg-primary/10"
      >
        <ImageIcon class="h-5 w-5 text-muted-foreground transition-colors group-hover:text-primary" />
      </span>
      <span class="block text-sm font-medium text-foreground">{{ t('nadota.clickToUploadImage') }}</span>
      <span class="mt-1 block text-xs text-muted-foreground">{{ t('nadota.orDragAndDrop') }}</span>
      <span class="mt-2 block text-xs text-muted-foreground">
        {{ acceptedTypes.join(', ').toUpperCase() }} · {{ t('nadota.max') }} {{ maxSizeMB }}MB · {{ totalCount }}/{{ maxFiles }}
      </span>
    </button>
  </div>
</template>
