<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Info, AlertCircle, AlertTriangle, CheckCircle2, InfoIcon } from 'lucide-vue-next'
import type { ShowFieldConfig } from '@/modules/nadota/types/ShowViewConfig'
import { Alert, AlertDescription } from '@/modules/nadota/ui/alert'
import { FieldMode, FieldType } from '@/modules/nadota/types/FieldType'
import { useFieldLoader } from '@/modules/nadota/hooks/useFieldLoader'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/modules/nadota/ui/tooltip'

interface Props {
  /**
   * Configuración del campo
   */
  field: ShowFieldConfig

  /**
   * Item con los datos
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  item: any

  /**
   * ID del recurso padre (para campos de relación)
   */
  parentId?: string | number

  /**
   * Nombre del recurso padre
   */
  parentResource?: string

  /**
   * Callback para refrescar datos
   */
  onRefresh?: () => void

  /**
   * Permisos de campo para attach/detach
   * Viene de permissions.fields[fieldKey] de la respuesta del recurso padre
   */
  fieldPermissions?: {
    attach?: boolean
    detach?: boolean
  }

  /**
   * Variante de estilo del campo:
   * - default: Línea de acento lateral con color primario
   * - elevated: Card con sombra sutil
   * - underline: Solo línea inferior
   * - minimal: Sin contenedor, solo contenido
   * - compact: Versión compacta
   */
  variant?: 'default' | 'elevated' | 'underline' | 'minimal' | 'compact'
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'default',
})

const { t, te } = useI18n()

const { loadField } = useFieldLoader({ defaultMode: FieldMode.SHOW })

/**
 * Helper para traducir con fallback
 */
const translateLabel = (key: string): string => {
  return te(key) ? t(key) : key
}

/**
 * Componente del campo basado en el tipo
 */
const FieldComponent = computed(() => {
  return loadField(props.field.type as FieldType, FieldMode.SHOW)
})

/**
 * Clase de span para el grid (responsive)
 */
const spanClass = computed(() => {
  const span = props.field.span

  if (span === 'full') return 'col-span-12'

  if (typeof span === 'number') {
    return `col-span-12 sm:col-span-${span}`
  }

  return 'col-span-12 sm:col-span-6'
})

/**
 * Si el campo tiene icono configurado
 */
const hasIcon = computed(() => !!props.field.icon)

/**
 * Si el campo es una relación que usa collapsible
 * Estos campos necesitan un wrapper sin flex para que el Collapsible funcione correctamente
 */
const isRelationField = computed(() => {
  const relationTypes: FieldType[] = [
    FieldType.BELONGS_TO_MANY,
    FieldType.HAS_MANY,
    FieldType.HAS_MANY_THROUGH,
    FieldType.MORPH_TO_MANY,
    FieldType.MORPHED_BY_MANY,
    FieldType.MORPH_MANY,
  ]
  return relationTypes.includes(props.field.type as FieldType)
})

/**
 * Lo que va en el ⓘ junto a la etiqueta: el `helpText` y, en la ficha, también la ayuda que el
 * backend manda como alert `info` (en el formulario se ve abierta; aquí solo estorbaba la lectura).
 */
const tooltipText = computed(() => {
  const parts: string[] = []
  if (props.field.helpText) parts.push(translateLabel(props.field.helpText))
  if (props.field.alert && (props.field.alert.type ?? 'info') === 'info') {
    parts.push(translateLabel(props.field.alert.text))
  }
  return parts.join('\n\n')
})

/**
 * Configuración del alert según el tipo
 */
const alertConfig = computed(() => {
  if (!props.field.alert) return null

  const configs = {
    // `info` es ayuda, no un aviso: texto gris sin caja (igual que en el formulario, CreateFormField).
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
  <div
    v-if="field.type !== 'hidden'"
    :class="[spanClass, field.className]"
    role="group"
    class="rounded-md"
    :aria-labelledby="`field-label-${field.id || field.key}`"
  >
    <!-- ═══════════════════════════════════════════════════════════════ -->
    <!-- VARIANTE: DEFAULT - Sin sangría propia: el padding lo pone la card -->
    <!-- ═══════════════════════════════════════════════════════════════ -->
    <template v-if="variant === 'default'">
      <div class="group relative py-1.5">
        <!-- Label -->
        <label
          :id="`field-label-${field.id || field.key}`"
          class="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground uppercase tracking-wider mb-1"
        >
          <component
            v-if="hasIcon"
            :is="field.icon"
            class="h-3 w-3 text-primary/50"
            aria-hidden="true"
          />
          <span>{{ translateLabel(field.label) }}</span>
          <TooltipProvider v-if="tooltipText">
            <Tooltip>
              <TooltipTrigger as-child>
                <Info
                  class="h-3 w-3 text-muted-foreground/50 hover:text-primary cursor-help transition-colors"
                />
              </TooltipTrigger>
              <TooltipContent side="top" class="max-w-xs text-xs whitespace-pre-line">
                {{ tooltipText }}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </label>

        <!-- Valor -->
        <div
          :class="[
            'text-sm text-foreground font-medium min-h-[1.5rem]',
            !isRelationField && 'flex items-center',
          ]"
        >
          <component
            :is="FieldComponent"
            :field="field"
            :item="item"
            :parent-id="parentId"
            :parent-resource="parentResource"
            :on-refresh="onRefresh"
            :field-permissions="fieldPermissions"
          />
        </div>

        <!-- Alert -->
        <div v-if="field.alert && alertConfig && alertConfig.boxed !== false" class="mt-2">
          <div
            :class="[
              'flex items-start gap-1.5 text-xs',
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
      </div>
    </template>

    <!-- ═══════════════════════════════════════════════════════════════ -->
    <!-- VARIANTE: ELEVATED - Card con sombra sutil                     -->
    <!-- ═══════════════════════════════════════════════════════════════ -->
    <template v-else-if="variant === 'elevated'">
      <div
        class="bg-card shadow-sm rounded-xl p-4 hover:shadow-md transition-shadow duration-200"
      >
        <!-- Label -->
        <label
          :id="`field-label-${field.id || field.key}`"
          class="flex items-center gap-1.5 text-xs font-medium text-muted-foreground mb-2"
        >
          <component
            v-if="hasIcon"
            :is="field.icon"
            class="h-3.5 w-3.5 text-primary"
            aria-hidden="true"
          />
          <span>{{ translateLabel(field.label) }}</span>
          <TooltipProvider v-if="tooltipText">
            <Tooltip>
              <TooltipTrigger as-child>
                <Info
                  class="h-3 w-3 text-muted-foreground/40 hover:text-primary cursor-help transition-colors"
                />
              </TooltipTrigger>
              <TooltipContent side="top" class="max-w-xs text-xs whitespace-pre-line">
                {{ tooltipText }}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </label>

        <!-- Valor -->
        <div
          :class="[
            'text-base text-foreground font-semibold min-h-[1.5rem]',
            !isRelationField && 'flex items-center',
          ]"
        >
          <component
            :is="FieldComponent"
            :field="field"
            :item="item"
            :parent-id="parentId"
            :parent-resource="parentResource"
            :on-refresh="onRefresh"
            :field-permissions="fieldPermissions"
          />
        </div>

        <!-- Alert -->
        <div v-if="field.alert && alertConfig && alertConfig.boxed !== false" class="mt-2">
          <div
            :class="[
              'flex items-start gap-1.5 text-xs',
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
      </div>
    </template>

    <!-- ═══════════════════════════════════════════════════════════════ -->
    <!-- VARIANTE: UNDERLINE - Solo línea inferior                      -->
    <!-- ═══════════════════════════════════════════════════════════════ -->
    <template v-else-if="variant === 'underline'">
      <div
        class="py-3 border-b border-border/40 hover:border-primary/30 transition-colors duration-200"
      >
        <!-- Label -->
        <label
          :id="`field-label-${field.id || field.key}`"
          class="flex items-center gap-1.5 text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-widest mb-1.5"
        >
          <component v-if="hasIcon" :is="field.icon" class="h-3 w-3" aria-hidden="true" />
          <span>{{ translateLabel(field.label) }}</span>
          <TooltipProvider v-if="tooltipText">
            <Tooltip>
              <TooltipTrigger as-child>
                <Info
                  class="h-3 w-3 text-muted-foreground/30 hover:text-muted-foreground cursor-help transition-colors"
                />
              </TooltipTrigger>
              <TooltipContent side="top" class="max-w-xs text-xs whitespace-pre-line">
                {{ tooltipText }}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </label>

        <!-- Valor -->
        <div
          :class="[
            'text-sm text-foreground min-h-[1.25rem]',
            !isRelationField && 'flex items-center',
          ]"
        >
          <component
            :is="FieldComponent"
            :field="field"
            :item="item"
            :parent-id="parentId"
            :parent-resource="parentResource"
            :on-refresh="onRefresh"
            :field-permissions="fieldPermissions"
          />
        </div>

        <!-- Alert -->
        <div v-if="field.alert && alertConfig && alertConfig.boxed !== false" class="mt-2">
          <div
            :class="[
              'flex items-start gap-1.5 text-xs',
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
      </div>
    </template>

    <!-- ═══════════════════════════════════════════════════════════════ -->
    <!-- VARIANTE: MINIMAL - Sin contenedor                             -->
    <!-- ═══════════════════════════════════════════════════════════════ -->
    <template v-else-if="variant === 'minimal'">
      <div class="py-1">
        <!-- Label inline con valor -->
        <div :class="['flex gap-2 flex-wrap', !isRelationField && 'items-baseline']">
          <label
            :id="`field-label-${field.id || field.key}`"
            class="text-xs text-muted-foreground whitespace-nowrap"
          >
            {{ translateLabel(field.label) }}:
          </label>
          <div
            :class="[
              'text-sm text-foreground font-medium gap-1',
              !isRelationField && 'flex items-center',
              isRelationField && 'flex-1',
            ]"
          >
            <component
              :is="FieldComponent"
              :field="field"
              :item="item"
              :parent-id="parentId"
              :parent-resource="parentResource"
              :on-refresh="onRefresh"
            />
            <TooltipProvider v-if="tooltipText && !isRelationField">
              <Tooltip>
                <TooltipTrigger as-child>
                  <Info
                    class="h-3 w-3 text-muted-foreground/30 hover:text-primary cursor-help transition-colors"
                  />
                </TooltipTrigger>
                <TooltipContent side="top" class="max-w-xs text-xs whitespace-pre-line">
                  {{ tooltipText }}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>

        <!-- Alert -->
        <div v-if="field.alert && alertConfig && alertConfig.boxed !== false" class="mt-1.5">
          <div
            :class="[
              'flex items-start gap-1.5 text-xs',
              alertConfig.boxed !== false && 'gap-2 px-2.5 py-1.5 rounded-md border',
              alertConfig.class,
            ]"
          >
            <component
              :is="alertConfig.icon"
              :class="['h-3 w-3 mt-0.5 shrink-0', alertConfig.iconClass]"
            />
            <span>{{ translateLabel(field.alert.text) }}</span>
          </div>
        </div>
      </div>
    </template>

    <!-- ═══════════════════════════════════════════════════════════════ -->
    <!-- VARIANTE: COMPACT - Versión compacta                           -->
    <!-- ═══════════════════════════════════════════════════════════════ -->
    <template v-else-if="variant === 'compact'">
      <div class="px-2 py-1.5">
        <label
          :id="`field-label-${field.id || field.key}`"
          class="text-[10px] font-medium text-muted-foreground uppercase tracking-wide block mb-0.5"
        >
          {{ translateLabel(field.label) }}
        </label>
        <div
          :class="['text-sm text-foreground min-h-[1rem]', !isRelationField && 'flex items-center']"
        >
          <component
            :is="FieldComponent"
            :field="field"
            :item="item"
            :parent-id="parentId"
            :parent-resource="parentResource"
            :on-refresh="onRefresh"
            :field-permissions="fieldPermissions"
          />
        </div>

        <!-- Alert -->
        <div v-if="field.alert && alertConfig" class="mt-1.5">
          <div
            :class="[
              'flex items-start gap-1.5 text-[10px]',
              alertConfig.boxed !== false && 'gap-2 px-2 py-1 rounded border',
              alertConfig.class,
            ]"
          >
            <component
              :is="alertConfig.icon"
              :class="['h-3 w-3 mt-0.5 shrink-0', alertConfig.iconClass]"
            />
            <span>{{ translateLabel(field.alert.text) }}</span>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
