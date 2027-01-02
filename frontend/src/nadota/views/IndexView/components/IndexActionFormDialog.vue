<script setup lang="ts" generic="T extends { id: string | number }">
import { computed, shallowRef, watch, type Component } from 'vue'
import { resolveCustomComponent } from '@/modules/nadota/registry/customComponents'
import { useI18n } from 'vue-i18n'
import { actionButtonLabel } from '@/modules/nadota/utils/actionButtonLabel'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/modules/nadota/ui/dialog'
import { Button } from '@/modules/nadota/ui/button'
import { Label } from '@/modules/nadota/ui/label'
import { Badge } from '@/modules/nadota/ui/badge'
import { Loader2 } from 'lucide-vue-next'
import { useFieldLoader } from '@/modules/nadota/hooks/useFieldLoader'
import { FieldMode } from '@/modules/nadota/types/FieldType'
import { resolveFieldType } from '@/modules/nadota/utils/resolveFieldType'
import type { FieldConfig } from '@/modules/nadota/types/FieldConfig'
import type { ApiAction, ApiActionField } from '@/modules/nadota/types/ActionTypes'

const { t } = useI18n()

/**
 * Helper para traducir con fallback
 * Si la key existe en i18n, traduce; si no, retorna el valor original
 */
function translateLabel(value: string | undefined | null): string {
  if (!value) return ''
  // t() retorna la traducción si existe, o la key si no existe
  return t(value)
}

interface Props {
  /**
   * Si el dialog está abierto
   */
  open: boolean

  /**
   * Acción activa
   */
  action: ApiAction | null

  /**
   * Datos del formulario (v-model)
   */
  modelValue: Record<string, unknown>

  /**
   * Errores de validación por campo
   */
  errors?: Record<string, string[]>

  /**
   * Si está ejecutando la acción
   */
  loading?: boolean

  /**
   * Cantidad de items seleccionados
   */
  selectedCount?: number

  /**
   * Items seleccionados (para componentes personalizados)
   */
  selectedItems?: T[]
}

interface Emits {
  (e: 'update:open', value: boolean): void
  (e: 'update:modelValue', value: Record<string, unknown>): void
  (e: 'confirm'): void
  (e: 'cancel'): void
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  errors: () => ({}),
  selectedCount: 0,
  selectedItems: () => []
})

const emit = defineEmits<Emits>()

// Field loader para cargar componentes de formulario
const { loadField } = useFieldLoader({ defaultMode: FieldMode.FORM })

// ============================================
// Custom Component Loading
// ============================================

/**
 * Componente personalizado cargado dinámicamente
 */
const customComponent = shallowRef<Component | null>(null)

/**
 * Si la acción tiene un componente personalizado
 */
const hasCustomComponent = computed(() => {
  return !!props.action?.component
})

/**
 * Cargar componente personalizado cuando cambia la acción
 */
watch(
  () => props.action?.component,
  async (componentPath) => {
    if (!componentPath) {
      customComponent.value = null
      return
    }

    try {
      // Normalizar la ruta (agregar .vue si no tiene extensión)
      let normalizedPath = componentPath
      if (!normalizedPath.endsWith('.vue')) {
        normalizedPath = `${normalizedPath}.vue`
      }

      // Buscar en el mapa de piezas custom de la app (createNadota({ components }))
      const loader = await resolveCustomComponent(normalizedPath, 'actionForm')

      if (loader) {
        const module = await loader() as { default: Component }
        customComponent.value = module.default
      } else {
        console.error(`[IndexActionFormDialog] Component not found: ${normalizedPath}`)
        customComponent.value = null
      }
    } catch (error) {
      console.error(`[IndexActionFormDialog] Failed to load component: ${componentPath}`, error)
      customComponent.value = null
    }
  },
  { immediate: true }
)

/**
 * Convertir ApiActionField a FieldConfig
 * Traduce los textos que pueden ser keys de i18n
 */
function apiFieldToFieldConfig(apiField: ApiActionField): FieldConfig {
  const fieldType = resolveFieldType({ type: apiField.type }, FieldMode.FORM)

  return {
    id: apiField.attribute,
    key: apiField.attribute,
    label: translateLabel(apiField.label),
    type: fieldType,
    placeholder: translateLabel(apiField.placeholder),
    helpText: translateLabel(apiField.helpText),
    required: apiField.required || apiField.rules?.includes('required'),
    options: apiField.options?.map(opt => ({
      value: opt.value,
      label: translateLabel(opt.label)
    })),
    componentProps: apiField.props
  }
}

/**
 * Campos convertidos a FieldConfig
 */
const fieldConfigs = computed<FieldConfig[]>(() => {
  if (!props.action?.fields) return []
  return props.action.fields.map(apiFieldToFieldConfig)
})

/**
 * Si la acción tiene campos de formulario
 */
const hasFields = computed(() => fieldConfigs.value.length > 0)

/**
 * Si la acción solo necesita confirmación (sin campos)
 */
const isConfirmationOnly = computed(() => {
  return !hasFields.value && props.action?.confirmText
})

/**
 * Título del dialog (traducido)
 */
const dialogTitle = computed(() => {
  return translateLabel(props.action?.name) || t('nadota.executeAction')
})

/**
 * Descripción del dialog (traducida)
 */
const dialogDescription = computed(() => {
  return props.action?.confirmText ? translateLabel(props.action.confirmText) : undefined
})

/**
 * Variante del botón de confirmar
 */
const confirmButtonVariant = computed(() => {
  return props.action?.destructive ? 'destructive' : 'default'
})

/**
 * Texto del botón de confirmar (traducido)
 */
const confirmButtonText = computed(() => {
  return actionButtonLabel(props.action?.confirmButtonText, 'confirm', translateLabel, t('nadota.execute'))
})

/**
 * Texto del botón de cancelar (traducido)
 */
const cancelButtonText = computed(() => {
  return actionButtonLabel(props.action?.cancelButtonText, 'cancel', translateLabel, t('nadota.common.cancel'))
})

/**
 * Texto del badge de selección
 */
const selectionText = computed(() => {
  if (props.selectedCount === 0) return ''
  if (props.selectedCount === 1) return t('nadota.itemSelected', { count: 1 })
  return t('nadota.itemsSelected', { count: props.selectedCount })
})

/**
 * Actualizar valor de un campo
 */
function updateFieldValue(fieldKey: string, value: unknown) {
  emit('update:modelValue', {
    ...props.modelValue,
    [fieldKey]: value
  })
}

/**
 * Obtener valor de un campo
 */
function getFieldValue(fieldKey: string): unknown {
  return props.modelValue[fieldKey]
}

/**
 * Obtener errores de un campo
 */
function getFieldErrors(fieldKey: string): string[] {
  return props.errors?.[fieldKey] || []
}

/**
 * Verificar si un campo tiene errores
 */
function hasFieldError(fieldKey: string): boolean {
  return getFieldErrors(fieldKey).length > 0
}

/**
 * Manejar cambio de apertura del dialog
 */
function handleOpenChange(value: boolean) {
  emit('update:open', value)
  if (!value) {
    emit('cancel')
  }
}

/**
 * Manejar submit del formulario: el botón, Enter en un campo o el componente personalizado.
 */
function handleSubmit() {
  // Una ventana, una acción: cerrándose sigue a la vista 200 ms, y ahí ya no confirma nada.
  if (!props.open || props.loading) return
  emit('confirm')
}
</script>

<template>
  <Dialog :open="open" @update:open="handleOpenChange">
    <DialogContent class="max-w-lg">
      <DialogHeader>
        <DialogTitle class="flex items-center gap-2">
          {{ dialogTitle }}
          <Badge v-if="selectedCount > 0" variant="secondary" class="font-normal">
            {{ selectionText }}
          </Badge>
        </DialogTitle>
        <DialogDescription v-if="dialogDescription">
          {{ dialogDescription }}
        </DialogDescription>
      </DialogHeader>

      <!-- Componente personalizado -->
      <template v-if="hasCustomComponent && customComponent">
        <component
          :is="customComponent"
          :action="action"
          :selected-items="selectedItems"
          :selected-count="selectedCount"
          :model-value="modelValue"
          :errors="errors"
          :loading="loading"
          @update:model-value="(value: Record<string, unknown>) => emit('update:modelValue', value)"
          @confirm="handleSubmit"
          @cancel="emit('cancel')"
        />
      </template>

      <!-- Formulario con campos dinámicos -->
      <template v-else>
        <form v-if="hasFields" class="space-y-4 py-4" @submit.prevent="handleSubmit">
          <div v-for="fieldConfig in fieldConfigs" :key="fieldConfig.id" class="space-y-2">
            <Label :for="fieldConfig.id" :class="{ 'text-destructive': hasFieldError(fieldConfig.key) }">
              {{ fieldConfig.label }}
              <span v-if="fieldConfig.required" class="text-destructive">*</span>
            </Label>

            <component
              :is="loadField(fieldConfig.type)"
              :field="fieldConfig"
              :model-value="getFieldValue(fieldConfig.key)"
              :class="{ 'border-destructive': hasFieldError(fieldConfig.key) }"
              @update:model-value="(value: unknown) => updateFieldValue(fieldConfig.key, value)"
            />

            <!-- Texto de ayuda -->
            <p v-if="fieldConfig.helpText && !hasFieldError(fieldConfig.key)" class="text-xs text-muted-foreground">
              {{ fieldConfig.helpText }}
            </p>

            <!-- Errores de validación -->
            <p v-if="hasFieldError(fieldConfig.key)" class="text-xs text-destructive">
              {{ getFieldErrors(fieldConfig.key)[0] }}
            </p>
          </div>
        </form>

        <!-- Modo solo confirmación (sin campos) -->
        <div v-else-if="isConfirmationOnly" class="py-4">
          <!-- El confirmText ya se muestra en DialogDescription -->
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            :disabled="loading"
            @click="emit('cancel')"
          >
            {{ cancelButtonText }}
          </Button>
          <Button
            type="submit"
            :variant="confirmButtonVariant"
            :disabled="loading || !open"
            @click="handleSubmit"
          >
            <Loader2 v-if="loading" class="mr-2 h-4 w-4 animate-spin" />
            {{ confirmButtonText }}
          </Button>
        </DialogFooter>
      </template>
    </DialogContent>
  </Dialog>
</template>
