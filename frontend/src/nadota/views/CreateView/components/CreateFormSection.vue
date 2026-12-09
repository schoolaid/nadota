<script setup lang="ts">
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ChevronDown } from 'lucide-vue-next'
import { cn } from '@/modules/nadota/utils/cn'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/modules/nadota/ui/collapsible'
import type { FormSectionConfig } from '../../../types/CreateViewConfig'

interface Props {
  /**
   * Configuración de la sección
   */
  config?: FormSectionConfig

  /**
   * Título de la sección (alternativa a config)
   */
  title?: string

  /**
   * Descripción de la sección
   */
  description?: string

  /**
   * Si la sección es colapsable
   */
  collapsible?: boolean

  /**
   * Si está colapsada por defecto
   */
  defaultCollapsed?: boolean

  /**
   * Número de columnas del grid
   */
  columns?: 1 | 2 | 3 | 4

  /**
   * Clase CSS adicional
   */
  class?: string

  /**
   * Variante de estilo
   * - default: Card con borde
   * - elevated: Card con sombra
   * - flat: Sin borde ni sombra
   */
  variant?: 'default' | 'elevated' | 'flat'
}

const props = withDefaults(defineProps<Props>(), {
  collapsible: false,
  defaultCollapsed: false,
  columns: 1,
  variant: 'default'
})

const { t } = useI18n()

// Estado de colapso
const isOpen = ref(!(props.config?.defaultCollapsed ?? props.defaultCollapsed))

// Computed props (priorizan config sobre props directos)
const sectionTitle = computed(() => {
  const title = props.config?.title ?? props.title
  return title ? t(title) : ''
})

const sectionDescription = computed(() => {
  const desc = props.config?.description ?? props.description
  return desc ? t(desc) : ''
})

const isCollapsible = computed(() => {
  return props.config?.collapsible ?? props.collapsible
})

const gridColumns = computed(() => {
  const cols = props.config?.columns ?? props.columns
  return {
    1: 'grid-cols-1',
    2: 'grid-cols-1 md:grid-cols-2',
    3: 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3',
    4: 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4'
  }[cols]
})

// Icono de la sección
const sectionIcon = computed(() => props.config?.icon)

// Clases del contenedor según variante
const containerClasses = computed(() => {
  const base = 'rounded-xl bg-card transition-all duration-200'

  switch (props.variant) {
    case 'elevated':
      return `${base} shadow-sm hover:shadow-md border border-border/20`
    case 'flat':
      return `${base} bg-transparent`
    default:
      return `${base} border border-border/30`
  }
})
</script>

<template>
  <div
    :class="cn(
      containerClasses,
      props.class,
      config?.className
    )"
  >
    <!-- Sección colapsable -->
    <Collapsible v-if="isCollapsible" v-model:open="isOpen">
      <CollapsibleTrigger
        class="flex items-center justify-between w-full px-5 py-4 hover:bg-muted/30 transition-colors rounded-t-xl group"
        type="button"
      >
        <div class="flex items-center gap-3">
          <!-- Icono con fondo -->
          <div
            v-if="sectionIcon"
            class="flex items-center justify-center h-9 w-9 rounded-lg bg-primary/10 text-primary group-hover:bg-primary/15 transition-colors"
          >
            <component :is="sectionIcon" class="h-4.5 w-4.5" />
          </div>
          <div class="text-left">
            <h3 v-if="sectionTitle" class="font-semibold text-sm text-foreground">
              {{ sectionTitle }}
            </h3>
            <p v-if="sectionDescription" class="text-xs text-muted-foreground mt-0.5">
              {{ sectionDescription }}
            </p>
          </div>
        </div>
        <div class="flex items-center justify-center h-7 w-7 rounded-md bg-muted/50 group-hover:bg-muted transition-colors">
          <ChevronDown
            class="h-4 w-4 text-muted-foreground transition-transform duration-200"
            :class="{ '-rotate-90': !isOpen }"
          />
        </div>
      </CollapsibleTrigger>

      <CollapsibleContent>
        <div class="px-5 pb-5 pt-2">
          <div :class="cn('grid gap-5', gridColumns)">
            <slot />
          </div>
        </div>
      </CollapsibleContent>
    </Collapsible>

    <!-- Sección no colapsable -->
    <template v-else>
      <!-- Header -->
      <div
        v-if="sectionTitle || sectionDescription"
        class="px-5 pt-5 pb-2"
      >
        <div class="flex items-center gap-3">
          <!-- Icono con fondo -->
          <div
            v-if="sectionIcon"
            class="flex items-center justify-center h-9 w-9 rounded-lg bg-primary/10 text-primary"
          >
            <component :is="sectionIcon" class="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 v-if="sectionTitle" class="font-semibold text-sm text-foreground">
              {{ sectionTitle }}
            </h3>
            <p v-if="sectionDescription" class="text-xs text-muted-foreground mt-0.5">
              {{ sectionDescription }}
            </p>
          </div>
        </div>
      </div>

      <!-- Content -->
      <div
        class="px-5 pb-5"
        :class="{ 'pt-4': sectionTitle || sectionDescription, 'pt-5': !sectionTitle && !sectionDescription }"
      >
        <div :class="cn('grid gap-5', gridColumns)">
          <slot />
        </div>
      </div>
    </template>
  </div>
</template>
