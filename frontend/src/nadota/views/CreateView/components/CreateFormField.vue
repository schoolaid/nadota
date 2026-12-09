<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { InfoIcon, AlertTriangle, AlertCircle, CheckCircle2 } from 'lucide-vue-next'
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/modules/nadota/ui/form'
import { FieldType } from '@/modules/nadota/types/FieldType'
import type { FormFieldConfig } from '../../../types/CreateViewConfig'

interface Props {
  /**
   * Configuración del campo
   */
  field: FormFieldConfig

  /**
   * Nombre del campo en el formulario (para vee-validate)
   */
  name: string

  /**
   * Si el campo está deshabilitado
   */
  disabled?: boolean

  /**
   * Variante de estilo:
   * - default: Estilo básico
   * - card: Card con fondo sutil
   * - minimal: Sin contenedor visual
   */
  variant?: 'default' | 'card' | 'minimal'
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'default',
})

const { t, te } = useI18n()

/**
 * Traduce con fallback: si la key no existe en i18n, retorna la key tal cual
 */
const translateLabel = (key: string): string => {
  return te(key) ? t(key) : key
}

/**
 * Tipos de campo que usan layout inline (checkbox, boolean; Toggle llega como boolean)
 */
const INLINE_TYPES = [FieldType.CHECKBOX, FieldType.BOOLEAN]

/**
 * Si el campo usa layout inline
 */
const isInlineField = computed(() => INLINE_TYPES.includes(props.field.type))

/**
 * Label traducido
 */
const label = computed(() => {
  if (!props.field.label) return ''
  return translateLabel(props.field.label)
})

/**
 * Placeholder traducido
 */
const placeholder = computed(() => {
  if (!props.field.placeholder) return ''
  const text = translateLabel(props.field.placeholder)
  // El backend suele mandar como placeholder la misma clave que la etiqueta: «Servicio» arriba y
  // «Servicio» dentro de la caja no ayuda. Sin placeholder, el campo usa el suyo por defecto.
  return text === label.value ? '' : text
})

/**
 * Help text traducido
 */
const helpText = computed(() => {
  if (!props.field.helpText) return ''
  return translateLabel(props.field.helpText)
})

/**
 * Si el campo es requerido
 */
const isRequired = computed(() => props.field.required === true)

/**
 * Si el campo está deshabilitado
 */
const isDisabled = computed(() => props.disabled || props.field.disabled || props.field.readonly)

/**
 * Si tiene icono
 */
const hasIcon = computed(() => !!props.field.icon)

/**
 * El campo que recibe el control. Si el placeholder repetía la etiqueta va sin él: los controles
 * caen a `field.placeholder` cuando el prop viene vacío, y ese valor es la clave i18n cruda.
 */
const slotField = computed(() =>
  props.field.placeholder && !placeholder.value ? { ...props.field, placeholder: undefined } : props.field,
)

/**
 * Configuración del alert según el tipo
 */
const alertConfig = computed(() => {
  if (!props.field.alert) return null

  const configs = {
    // `info` es ayuda, no un aviso: texto gris bajo el campo, sin caja. Con un recuadro azul en
    // casi cada campo el formulario se leía como una lista de alertas.
    info: {
      icon: InfoIcon,
      class: 'text-muted-foreground',
      iconClass: 'text-muted-foreground/60',
      boxed: false,
    },
    warning: {
      icon: AlertTriangle,
      class:
        'bg-warning/10 border-warning/30 text-warning-ink',
      iconClass: 'text-warning-ink',
      boxed: true,
    },
    error: {
      icon: AlertCircle,
      class:
        'bg-destructive/10 border-destructive/30 text-destructive-ink',
      iconClass: 'text-destructive-ink',
      boxed: true,
    },
    success: {
      icon: CheckCircle2,
      class:
        'bg-success/10 border-success/30 text-success-ink',
      iconClass: 'text-success-ink',
      boxed: true,
    },
  }

  return configs[props.field.alert.type] || configs.info
})
</script>

<template>
  <FormField v-slot="{ componentField, errorMessage }" :name="name">
    <!-- ═══════════════════════════════════════════════════════════════ -->
    <!-- Layout INLINE para checkbox/toggle/boolean                     -->
    <!-- ═══════════════════════════════════════════════════════════════ -->
    <FormItem
      v-if="isInlineField"
      :class="[
        // Un componente propio sin nada que mostrar se marca con `data-form-field-empty`
        'relative has-[[data-form-field-empty]]:hidden',
        variant === 'card' && 'rounded-lg bg-muted/30 px-4 py-3 border-b-0',
        variant === 'default' && 'py-2',
        variant === 'minimal' && 'py-2',
      ]"
    >
      <div class="flex items-center gap-3">
        <FormControl>
          <slot
            :component-field="componentField"
            :field="slotField"
            :placeholder="placeholder"
            :disabled="isDisabled"
          />
        </FormControl>
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-1.5">
            <FormLabel
              v-if="label"
              class="text-sm font-medium text-foreground cursor-pointer leading-tight"
            >
              {{ label }}
            </FormLabel>
            <span v-if="isRequired" class="text-primary text-xs font-medium">*</span>
          </div>
          <!-- Ayuda siempre abierta: un tooltip no se ve en táctil ni con teclado -->
          <FormDescription
            v-if="helpText"
            class="text-xs text-muted-foreground leading-relaxed mt-0.5"
          >
            {{ helpText }}
          </FormDescription>
        </div>
      </div>
      <div v-if="field.alert && alertConfig" class="mt-1.5">
        <div
          :class="[
            'flex items-start gap-1.5 text-xs leading-relaxed',
            alertConfig.boxed !== false && 'gap-2 px-3 py-2 rounded-md border',
            alertConfig.class,
          ]"
        >
          <component
            :is="alertConfig.icon"
            :class="['h-3.5 w-3.5 mt-0.5 shrink-0', alertConfig.iconClass]"
          />
          <span>{{ translateLabel(field.alert.text) }}</span>
        </div>
      </div>
      <FormMessage class="text-xs mt-1.5 pl-8" />
    </FormItem>

    <!-- ═══════════════════════════════════════════════════════════════ -->
    <!-- Layout NORMAL para otros campos                                -->
    <!-- ═══════════════════════════════════════════════════════════════ -->
    <FormItem
      v-else
      :class="[
        // Un componente propio sin nada que mostrar se marca con `data-form-field-empty`
        'relative has-[[data-form-field-empty]]:hidden',
        variant === 'card' &&
          'rounded-lg bg-muted/30 p-4 border border-border/30 border-b-border/30',
        variant === 'default' && 'py-0.5',
        variant === 'minimal' && 'py-0.5',
      ]"
    >
      <!-- Label -->
      <div v-if="label" class="flex items-center gap-1 mb-1.5">
        <component v-if="hasIcon" :is="field.icon" class="h-4 w-4 text-muted-foreground/50" />
        <FormLabel class="text-sm font-medium text-foreground leading-tight">
          {{ label }}
        </FormLabel>
        <span v-if="isRequired" class="text-primary text-xs font-medium">*</span>
      </div>

      <!-- Campo -->
      <FormControl>
        <slot
          :component-field="componentField"
          :field="slotField"
          :placeholder="placeholder"
          :disabled="isDisabled"
        />
      </FormControl>

      <!-- Ayuda siempre abierta (también sin etiqueta): un tooltip no se ve en táctil ni con teclado -->
      <FormDescription
        v-if="helpText"
        class="text-xs text-muted-foreground leading-relaxed mt-1.5"
      >
        {{ helpText }}
      </FormDescription>

      <!-- Alert -->
      <div v-if="field.alert && alertConfig" class="mt-1.5">
        <div
          :class="[
            'flex items-start gap-1.5 text-xs leading-relaxed',
            alertConfig.boxed !== false && 'gap-2 px-3 py-2 rounded-md border',
            alertConfig.class,
          ]"
        >
          <component
            :is="alertConfig.icon"
            :class="['h-3.5 w-3.5 mt-0.5 shrink-0', alertConfig.iconClass]"
          />
          <span>{{ translateLabel(field.alert.text) }}</span>
        </div>
      </div>

      <!-- Mensaje de error -->
      <FormMessage class="text-xs mt-1.5" />
    </FormItem>
  </FormField>
</template>
