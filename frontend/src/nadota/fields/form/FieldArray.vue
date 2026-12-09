<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/modules/nadota/ui/button'
import { Input } from '@/modules/nadota/ui/input'
import { Plus, X } from 'lucide-vue-next'
import type { FieldConfig } from '../../types/FieldConfig'

interface Props {
  field: FieldConfig
  modelValue?: Array<string> | null
  placeholder?: string
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => [],
  disabled: false
})

const emit = defineEmits<{
  'update:modelValue': [value: Array<string>]
  blur: []
  focus: []
}>()

const { t } = useI18n()

// Obtener valor inicial
const getInitialValue = (): string[] => {
  // Prioridad 1: modelValue
  if (props.modelValue && Array.isArray(props.modelValue)) {
    return [...props.modelValue]
  }
  // Prioridad 2: field.value
  if (props.field.value && Array.isArray(props.field.value)) {
    return [...props.field.value as string[]]
  }
  // Fallback: array vacío
  return []
}

// Estado local para los items
const internalItems = ref<string[]>(getInitialValue())

// vee-validate clona (klona) el valor en cada setFieldValue, así que el prop
// `modelValue` cambia de referencia en cada round-trip aunque el contenido
// sea igual. Sin este chequeo de contenido, este watcher y el que emite más
// abajo se retroalimentan en loop infinito ante cada addItem/removeItem.
function arraysEqual(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((item, i) => item === b[i])
}

// Sincronizar desde modelValue cuando cambia (del parent)
watch(
  () => props.modelValue,
  (newValue) => {
    if (newValue && Array.isArray(newValue)) {
      if (!arraysEqual(newValue, internalItems.value)) {
        internalItems.value = [...newValue]
      }
    } else if (newValue === null || newValue === undefined) {
      // Si el parent resetea a null/undefined, verificar field.value
      const fieldValue = props.field.value
      if (fieldValue && Array.isArray(fieldValue) && !arraysEqual(fieldValue as string[], internalItems.value)) {
        internalItems.value = [...fieldValue as string[]]
      }
    }
  }
)

// Sincronizar desde field.value al inicio (para edit mode)
watch(
  () => props.field.value,
  (newValue) => {
    if (newValue && Array.isArray(newValue) && internalItems.value.length === 0) {
      internalItems.value = [...newValue as string[]]
    }
  },
  { immediate: true }
)

// Emitir cambios cuando internalItems cambia
watch(
  internalItems,
  (newValue) => {
    emit('update:modelValue', [...newValue])
  },
  { deep: true }
)

const newItem = ref('')

const isDisabled = computed(() => {
  return props.disabled || props.field.disabled || props.field.readonly
})

const addItem = () => {
  if (newItem.value.trim()) {
    internalItems.value = [...internalItems.value, newItem.value.trim()]
    newItem.value = ''
  }
}

const removeItem = (index: number) => {
  const newItems = [...internalItems.value]
  newItems.splice(index, 1)
  internalItems.value = newItems
}

const handleKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Enter') {
    event.preventDefault()
    addItem()
  }
}
</script>

<template>
  <div class="space-y-2">
    <!-- Add new item -->
    <div class="flex gap-2">
      <Input
        v-model="newItem"
        :placeholder="placeholder || t('nadota.addItem')"
        :disabled="isDisabled"
        @keydown="handleKeydown"
        class="flex-1"
      />
      <Button
        type="button"
        variant="outline"
        size="icon"
        :disabled="isDisabled || !newItem.trim()"
        @click="addItem"
      >
        <Plus class="h-4 w-4" />
      </Button>
    </div>

    <!-- Items list -->
    <div v-if="internalItems.length > 0" class="border rounded-md divide-y">
      <div
        v-for="(item, index) in internalItems"
        :key="index"
        class="p-2 text-sm flex items-center justify-between group"
      >
        <span>{{ item }}</span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          class="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
          :disabled="isDisabled"
          @click="removeItem(index)"
        >
          <X class="h-4 w-4 text-destructive" />
        </Button>
      </div>
    </div>
  </div>
</template>
