<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import { useVModel } from '@vueuse/core'
import { Button } from '@/modules/nadota/ui/button'
import { Upload, File, X, FileText, Check } from 'lucide-vue-next'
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
// Se quitó el archivo ya guardado (se manda `clear`): field.value sigue con el path hasta guardar
const currentFileRemoved = ref(false)

const isDisabled = computed(() => {
  return props.disabled || props.field.disabled || props.field.readonly
})

// Get file config from field
const fileConfig = computed(() => props.field.file || {})

const currentFilePath = computed(() => {
  if (typeof props.field.value === 'object' && props.field.value !== null) {
    return (props.field.value as { path?: string }).path || null
  }
  return null
})

const currentFileName = computed(() => {
  const value = props.field.value as { name?: string } | null
  if (value?.name) {
    return value.name.split('?')[0]
  }
  if (!currentFilePath.value) return null
  const parts = currentFilePath.value.split('/')
  return parts[parts.length - 1].split('?')[0]
})

const acceptedTypes = computed(() => {
  const types = fileConfig.value.accept || props.field.componentProps?.acceptedTypes
  if (Array.isArray(types)) {
    return types.map(type => `.${type}`).join(',')
  }
  return '*'
})

const maxSize = computed(() => {
  return fileConfig.value.maxSize || props.field.componentProps?.maxSize || 10485760
})

const maxSizeMB = computed(() => {
  return Math.round(maxSize.value / 1048576)
})

const showCurrent = computed(() => !!currentFilePath.value && !selectedFile.value && !currentFileRemoved.value)

// Quitar el guardado solo si el backend lo dice (`props.clearable`; ver FieldImage): nadota 1.3.0 no
// manda la prop ni entiende `clear`. Un vacío no borra: es lo que sale también al descartar un archivo
// recién elegido.
const canRemoveCurrent = computed(() => !isDisabled.value && props.field.componentProps?.clearable === true)

const removeCurrentFile = () => {
  currentFileRemoved.value = true
  modelValue.value = FILE_CLEAR_VALUE
}

const isEmpty = computed(() => !showCurrent.value && !selectedFile.value)

const validateFile = (file: File): boolean => {
  if (file.size > maxSize.value) {
    toast.error(t('nadota.fileSizeMustBeLessThan', { size: maxSizeMB.value }))
    return false
  }

  const acceptedTypesArray = fileConfig.value.accept || props.field.componentProps?.acceptedTypes
  if (acceptedTypesArray && acceptedTypesArray.length > 0) {
    const fileExtension = file.name.split('.').pop()?.toLowerCase()
    if (!fileExtension || !acceptedTypesArray.includes(fileExtension)) {
      toast.error(t('nadota.fileTypeMustBeOneOf', { types: acceptedTypesArray.join(', ') }))
      return false
    }
  }

  return true
}

// Punto de entrada único para el picker y para el drop: así ambos validan igual.
// Si el archivo no pasa la validación se conserva lo que ya había seleccionado
// (soltar un archivo inválido no debe borrarte el que ya elegiste).
const acceptFile = (file: File): boolean => {
  if (!validateFile(file)) return false

  selectedFile.value = file
  modelValue.value = file
  currentFileRemoved.value = false

  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value)
  }
  previewUrl.value = URL.createObjectURL(file)

  return true
}

const handleFileSelect = (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  // Cancelar el diálogo no trae archivo: antes eso borraba la selección previa.
  if (!file) return

  // Limpiar el input deja volver a elegir el mismo archivo tras corregirlo.
  if (!acceptFile(file)) input.value = ''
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

const handleDrop = (event: DragEvent) => {
  event.preventDefault()
  isDragging.value = false
  if (isDisabled.value) return

  const file = event.dataTransfer?.files?.[0]
  if (file) acceptFile(file)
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

const formatFileSize = (size: number) => {
  const units = ['B', 'KB', 'MB', 'GB']
  let index = 0
  let formattedSize = size

  while (formattedSize >= 1024 && index < units.length - 1) {
    formattedSize /= 1024
    index++
  }

  return `${formattedSize.toFixed(2)} ${units[index]}`
}

const getFileIcon = (fileName: string) => {
  const ext = fileName.split('.').pop()?.toLowerCase()
  const documentExtensions = ['pdf', 'doc', 'docx', 'txt', 'rtf', 'odt']

  if (ext && documentExtensions.includes(ext)) {
    return FileText
  }

  return File
}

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

    <!-- Current file -->
    <div v-if="showCurrent" class="space-y-2">
      <div class="flex items-center gap-2 p-3 border rounded-lg bg-muted/30">
        <component :is="getFileIcon(currentFileName || '')" class="h-6 w-6 text-muted-foreground shrink-0" />
        <div class="flex-1 min-w-0">
          <p class="text-sm font-medium truncate">{{ currentFileName }}</p>
          <p class="text-xs text-muted-foreground">{{ t('nadota.currentFile') }}</p>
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
          :aria-label="t('nadota.common.removeItem', { label: currentFileName || field.label })"
          @click="removeCurrentFile"
          class="text-destructive hover:text-destructive"
        >
          <X class="h-4 w-4" />
        </Button>
      </div>
    </div>

    <!-- Selected new file -->
    <div v-else-if="selectedFile" class="space-y-2">
      <div class="flex items-center gap-2 p-3 border rounded-lg bg-success/10 border-success/30">
        <Check class="h-6 w-6 text-success-ink shrink-0" />
        <div class="flex-1 min-w-0">
          <p class="text-sm font-medium truncate">{{ selectedFile.name }}</p>
          <p class="text-xs text-muted-foreground">{{ formatFileSize(selectedFile.size) }} - {{ t('nadota.readyToUpload') }}</p>
        </div>
        <Button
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
        {{ t('nadota.fileWillBeUploadedWhenYouSave') }}
      </p>
    </div>

    <!-- No file: fila compacta (antes ~150px de alto para un solo botón) -->
    <div v-else>
      <div
        @click="!isDisabled && openFilePicker()"
        class="group flex items-center gap-3 border border-dashed border-border rounded-lg px-4 py-3 text-left transition-all cursor-pointer hover:bg-muted/30 hover:border-primary/50"
        :class="{
          'opacity-50 cursor-not-allowed': isDisabled,
          'border-primary bg-primary/5': isDragging
        }"
      >
        <div
          class="flex items-center justify-center h-9 w-9 shrink-0 rounded-full transition-colors group-hover:bg-primary/10"
          :class="isDragging ? 'bg-primary/10' : 'bg-muted/50'"
        >
          <Upload
            class="h-4 w-4 transition-colors group-hover:text-primary"
            :class="isDragging ? 'text-primary' : 'text-muted-foreground'"
          />
        </div>
        <div class="min-w-0">
          <p class="text-sm text-foreground">
            <span class="font-medium">{{ isDragging ? t('nadota.dropFileHere') : t('nadota.chooseFile') }}</span>
            <span v-if="!isDragging" class="text-muted-foreground"> · {{ t('nadota.orDragAndDrop') }}</span>
          </p>
          <p
            v-if="fileConfig.accept || maxSizeMB"
            class="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground"
          >
            <span v-if="fileConfig.accept" class="inline-flex items-center gap-1">
              <File class="h-3 w-3" />
              {{ fileConfig.accept.join(', ').toUpperCase() }}
            </span>
            <span v-if="maxSizeMB">{{ t('nadota.max') }} {{ maxSizeMB }}MB</span>
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
