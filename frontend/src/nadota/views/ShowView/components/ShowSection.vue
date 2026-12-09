<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { ChevronDown } from 'lucide-vue-next'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/modules/nadota/ui/collapsible'
import type { ShowSection as ShowSectionType } from '@/modules/nadota/types/ShowViewConfig'
import { useUserPreferences } from '@/modules/nadota/composables/utilities/useUserPreferences'
import ShowField from './ShowField.vue'

interface Props {
  /**
   * Configuración de la sección
   */
  section: ShowSectionType

  /**
   * Item con los datos
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  item: any

  /**
   * Clase de gap para el grid
   */
  gapClass?: string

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
   * Scope para persistir el estado colapsado (ej: 'show:users')
   */
  persistScope?: string

  /**
   * Permisos de campos por key (attach/detach por relación)
   * Viene de permissions.fields de la respuesta del recurso padre
   */
  fieldPermissions?: Record<string, { attach?: boolean; detach?: boolean }>
}

const props = defineProps<Props>()

// Preferencias de usuario (si hay scope)
const preferences = props.persistScope ? useUserPreferences(props.persistScope) : null

// Determinar estado inicial: preferencia guardada > defaultCollapsed
const getInitialState = (): boolean => {
  if (preferences && props.section.id) {
    const saved = preferences.isSectionCollapsed(props.section.id)
    // Si hay preferencia guardada, usarla (invertida porque isOpen es lo opuesto a collapsed)
    if (saved !== undefined) {
      return !saved
    }
  }
  return !props.section.defaultCollapsed
}

// Estado de colapso
const isOpen = ref(getInitialState())

// Persistir cambios
watch(isOpen, (open) => {
  if (preferences && props.section.id) {
    preferences.setSectionCollapsed(props.section.id, !open)
  }
})

/**
 * Si la sección es colapsable
 */
const isCollapsible = computed(() => props.section.collapsible === true)
</script>

<template>
  <!-- Sin padding horizontal: lo pone la card (CardContent de ShowView). -->
  <div class="py-3 first:pt-0 last:pb-0" :class="section.className">
    <!-- Header de sección colapsable: el hover se sale 8px hacia el padding de la card para que el
         título quede alineado con los campos. -->
    <Collapsible v-if="isCollapsible" v-model:open="isOpen">
      <CollapsibleTrigger
        class="flex items-center justify-between -mx-2 w-[calc(100%+1rem)] px-2 py-2 rounded-md hover:bg-muted/40 transition-colors"
      >
        <div class="flex items-center gap-2">
          <component
            :is="section.icon"
            v-if="section.icon"
            class="h-3.5 w-3.5 text-muted-foreground/70"
          />
          <div class="text-left">
            <h3 v-if="section.title" class="text-xs font-medium text-foreground/80">
              {{ section.title }}
            </h3>
            <p v-if="section.description" class="text-[10px] text-muted-foreground">
              {{ section.description }}
            </p>
          </div>
        </div>
        <ChevronDown
          class="h-3.5 w-3.5 text-muted-foreground/60 transition-transform duration-200"
          :class="{ '-rotate-90': !isOpen }"
        />
      </CollapsibleTrigger>

      <CollapsibleContent>
        <div class="pt-1">
          <div class="grid grid-cols-12 gap-3">
            <ShowField
              v-for="field in section.fields"
              :key="field.id"
              :field="field"
              :item="item"
              :parent-id="parentId"
              :parent-resource="parentResource"
              :on-refresh="onRefresh"
              :field-permissions="fieldPermissions?.[field.key]"
            />
          </div>
        </div>
      </CollapsibleContent>
    </Collapsible>

    <!-- Header de sección no colapsable -->
    <template v-else>
      <div v-if="section.title || section.description">
        <div class="flex items-center gap-2 mb-2">
          <component
            :is="section.icon"
            v-if="section.icon"
            class="h-3.5 w-3.5 text-muted-foreground/70"
          />
          <div>
            <h3 v-if="section.title" class="text-xs font-medium text-foreground/80">
              {{ section.title }}
            </h3>
            <p v-if="section.description" class="text-[10px] text-muted-foreground">
              {{ section.description }}
            </p>
          </div>
        </div>
      </div>

      <div :class="{ 'pt-1': section.title || section.description }">
        <div class="grid grid-cols-12 gap-3">
          <ShowField
            v-for="field in section.fields"
            :key="field.id"
            :field="field"
            :item="item"
            :parent-id="parentId"
            :parent-resource="parentResource"
            :on-refresh="onRefresh"
            :field-permissions="fieldPermissions?.[field.key]"
          />
        </div>
      </div>
    </template>
  </div>
</template>
