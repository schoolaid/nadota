<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import type { BaseFieldProps } from '@/modules/nadota'
import type { AnyCreateContext } from '@/modules/nadota/types/RelationTypes'
import { FieldType, FieldMode } from '@/modules/nadota/types/FieldType'
import { useFieldValue } from '../../composables/useFieldValue'
import { useFieldLoader } from '../../hooks/useFieldLoader'
import { useRelationCreateContext } from '@/modules/nadota/composables/useCreateContext'
import { ExternalLink, ChevronRight, FilePlus } from 'lucide-vue-next'
import { Button } from '@/modules/nadota/ui/button'
import { Badge } from '@/modules/nadota/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/modules/nadota/ui/table'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/modules/nadota/ui/collapsible'

interface Props extends BaseFieldProps {
  /**
   * ID del recurso padre
   */
  parentId?: string | number

  /**
   * Nombre del recurso padre
   */
  parentResource?: string

  /**
   * Permisos de campo para attach/detach
   * Viene de permissions.fields[fieldKey] de la respuesta del recurso padre
   * Nota: HasManyThrough no soporta attach/detach pero se incluye por consistencia
   */
  fieldPermissions?: {
    attach?: boolean
    detach?: boolean
  }
}

const props = defineProps<Props>()

const { buildCreateQueryParams } = useRelationCreateContext()

// Tipos validos de FieldType para validacion
const VALID_FIELD_TYPES = new Set(Object.values(FieldType))

// Umbral para mostrar collapsible (mas de N items)
const COLLAPSIBLE_THRESHOLD = 3

// Estado del collapsible - cerrado por defecto
const isOpen = ref(false)

const { loadField } = useFieldLoader({ defaultMode: FieldMode.INDEX })

const value = useFieldValue(() => props.field, () => props.item)

interface AttributeConfig {
  key: string
  label: string
  attribute?: string
  type: FieldType | string
  component?: string
  sortable?: boolean
  value?: unknown
  props?: Record<string, unknown>
  // Para relaciones
  resource?: string
  relationType?: string
  relationAttribute?: string
  relationAttributeKey?: string
  optionsUrl?: string
}

interface HasManyThroughItem {
  id: number | string
  label?: string
  name?: string
  title?: string
  resource?: string
  deletedAt?: string | null
  attributes?: AttributeConfig[]
  permissions?: {
    view?: boolean
    update?: boolean
    delete?: boolean
  }
}

interface HasManyThroughValue {
  data: HasManyThroughItem[]
  meta?: {
    total?: number
    resource?: string
    fields?: { key: string; label: string; sortable?: boolean }[]
    hasMore?: boolean
  }
}

/**
 * Extrae los items del value
 */
const items = computed<HasManyThroughItem[]>(() => {
  if (!value.value) return []

  // Si es un objeto con propiedad data
  if (typeof value.value === 'object' && 'data' in value.value) {
    const val = value.value as HasManyThroughValue
    return Array.isArray(val.data) ? val.data : []
  }

  // Si es un array directo
  if (Array.isArray(value.value)) {
    return value.value as HasManyThroughItem[]
  }

  return []
})

/**
 * Obtiene los campos/columnas desde los atributos del primer item
 */
const columns = computed<{ key: string; label: string; type: FieldType }[]>(() => {
  // Desde los atributos del primer item
  if (items.value.length > 0 && items.value[0].attributes && items.value[0].attributes.length > 0) {
    return items.value[0].attributes.map(attr => {
      const attrType = attr.type as string
      return {
        key: attr.key,
        label: attr.label,
        type: (VALID_FIELD_TYPES.has(attrType as FieldType) ? attrType : FieldType.TEXT) as FieldType,
      }
    })
  }

  return []
})

/**
 * Tiene columnas de atributos para mostrar
 * Si no hay, se mostrará la columna "Nombre" con el label
 */
const hasAttributeColumns = computed(() => columns.value.length > 0)

/**
 * Obtiene el label para mostrar
 */
function getLabel(item: HasManyThroughItem): string {
  return (
    item.label ||
    item.name ||
    item.title ||
    (item as any)[props.field.relation?.labelAttribute || 'label'] ||
    String(item.id)
  )
}

/**
 * Determina si el link esta habilitado
 */
function isLinkEnabled(item: HasManyThroughItem): boolean {
  if (!item.id) return false
  if (!item.resource) return false
  if (item.deletedAt) return false
  return true
}

/**
 * Genera la ruta para el item
 */
function getRoute(item: HasManyThroughItem) {
  if (!isLinkEnabled(item)) return null

  return {
    name: 'resources.show',
    params: {
      resourceName: item.resource,
      resourceId: String(item.id)
    }
  }
}

/**
 * Determinar si usar collapsible
 */
const useCollapsible = computed(() => items.value.length > COLLAPSIBLE_THRESHOLD)

/**
 * Determina si mostrar la columna de ID
 * Solo se muestra si al menos un item tiene ID
 */
const showIdColumn = computed(() => items.value.some(item => item.id !== undefined && item.id !== null))

/**
 * Obtiene el createContext desde componentProps
 */
const createContext = computed<AnyCreateContext | undefined>(() => {
  const componentProps = props.field.componentProps as Record<string, unknown> | undefined
  return componentProps?.createContext as AnyCreateContext | undefined
})

/**
 * Nombre del recurso relacionado
 */
const relatedResourceName = computed<string | null>(() => {
  // Desde createContext
  if (createContext.value?.relatedResource) {
    return createContext.value.relatedResource
  }
  // Desde la configuracion de la relacion
  if (props.field.relation?.resource) {
    return props.field.relation.resource
  }
  // Desde componentProps
  const componentProps = props.field.componentProps as Record<string, unknown> | undefined
  if (componentProps?.resource) {
    return componentProps.resource as string
  }
  // Desde meta
  const val = value.value as HasManyThroughValue | null
  if (val?.meta?.resource) {
    return val.meta.resource
  }
  // Desde el primer item
  if (items.value.length > 0 && items.value[0].resource) {
    return items.value[0].resource
  }
  return null
})

/**
 * Ruta para crear un nuevo elemento del recurso relacionado
 * Si hay createContext, incluye los query params de prefill/lock
 */
const createRoute = computed(() => {
  if (!relatedResourceName.value) return null

  // Si hay createContext, usar los query params
  if (createContext.value) {
    const queryParams = buildCreateQueryParams(createContext.value)
    return {
      name: 'resources.create',
      params: {
        resourceName: relatedResourceName.value
      },
      query: queryParams
    }
  }

  // Sin createContext, ruta simple
  return {
    name: 'resources.create',
    params: {
      resourceName: relatedResourceName.value
    }
  }
})

/**
 * Determina si se puede mostrar el boton de crear
 */
const canShowCreateButton = computed(() => {
  return !!relatedResourceName.value
})

/**
 * Obtiene el valor de un atributo del item
 */
function getAttributeValue(item: HasManyThroughItem, key: string): unknown {
  const attribute = item.attributes?.find(a => a.key === key)
  return attribute?.value
}

/**
 * Obtiene el componente para renderizar un campo
 */
function getFieldComponent(type: FieldType | string) {
  return loadField(type as FieldType, FieldMode.INDEX)
}

/**
 * Construye el field config para el componente
 * Pasa toda la informacion del atributo para que los campos como MorphTo funcionen
 */
function buildFieldConfig(column: { key: string; label: string; type: FieldType }, item: HasManyThroughItem) {
  const attribute = item.attributes?.find(a => a.key === column.key)

  if (!attribute) {
    return {
      id: column.key,
      key: column.key,
      label: column.label,
      type: column.type,
      value: null,
      componentProps: {},
    }
  }

  // Construir relation config si es un campo de relacion
  let relation = undefined
  if (attribute.type === 'morphTo' || attribute.type === FieldType.MORPH_TO) {
    relation = {
      resource: (attribute.value as any)?.resource || attribute.resource || '',
      keyAttribute: attribute.relationAttributeKey || 'id',
      labelAttribute: attribute.relationAttribute || 'label',
      typeAttribute: attribute.props?.morphTypeAttribute || 'type',
      idAttribute: attribute.props?.morphIdAttribute || 'id',
    }
  } else if (attribute.type === 'belongsTo' || attribute.type === FieldType.BELONGS_TO) {
    relation = {
      resource: (attribute.value as any)?.resource || attribute.resource || '',
      keyAttribute: attribute.relationAttributeKey || 'id',
      labelAttribute: attribute.relationAttribute || 'label',
    }
  }

  return {
    id: attribute.key,
    key: attribute.key,
    label: attribute.label,
    type: attribute.type as FieldType,
    value: attribute.value,
    relation,
    componentProps: attribute.props ?? {},
  }
}
</script>

<template>
  <div class="w-full">
    <!-- Sin items y sin capacidad de crear -->
    <div v-if="items.length === 0 && !canShowCreateButton" class="text-muted-foreground/50 text-xs">—</div>

    <!-- Sin items pero con capacidad de crear -->
    <div v-else-if="items.length === 0 && canShowCreateButton" class="space-y-2">
      <div class="flex items-center justify-end gap-1.5">
        <RouterLink v-if="createRoute" :to="createRoute">
          <Button
            variant="outline"
            size="sm"
            class="h-6 text-[11px] font-medium gap-1 border-border/30 hover:bg-chart-2/5 hover:text-chart-2 hover:border-chart-2/30 transition-all"
          >
            <FilePlus class="h-3 w-3" />
            {{ $t('nadota.common.create') }}
          </Button>
        </RouterLink>
      </div>
      <div class="flex flex-col items-center justify-center py-4 px-4 border border-dashed border-border/30 rounded-lg">
        <p class="text-xs text-muted-foreground">{{ $t('nadota.nadotaNoRelatedElements') }}</p>
      </div>
    </div>

    <!-- Con collapsible (muchos items) -->
    <Collapsible v-else-if="useCollapsible" v-model:open="isOpen" class="w-full">
      <div class="flex items-center justify-between gap-2 py-1">
        <CollapsibleTrigger class="flex items-center gap-2 group cursor-pointer flex-1 min-w-0">
          <ChevronRight
            class="h-4 w-4 text-muted-foreground/60 transition-transform duration-200 flex-shrink-0"
            :class="{ 'rotate-90': isOpen }"
          />
          <Badge variant="secondary" class="px-2 py-0.5 text-xs font-medium">
            {{ items.length }} {{ $t('nadota.nadotaElements') }}
          </Badge>
          <span class="text-xs text-muted-foreground/50 group-hover:text-muted-foreground transition-colors">
            {{ isOpen ? $t('nadota.nadotaHide') : $t('nadota.nadotaViewAll') }}
          </span>
        </CollapsibleTrigger>
        <div class="flex items-center gap-1.5 flex-shrink-0">
          <RouterLink v-if="canShowCreateButton && createRoute" :to="createRoute" @click.stop>
            <Button
              variant="outline"
              size="sm"
              class="h-6 text-[11px] font-medium gap-1 border-border/30 hover:bg-chart-2/5 hover:text-chart-2 hover:border-chart-2/30 transition-all"
            >
              <FilePlus class="h-3 w-3" />
              {{ $t('nadota.common.create') }}
            </Button>
          </RouterLink>
        </div>
      </div>
      <CollapsibleContent class="pt-2">
        <div class="rounded-md border border-border/30 overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow class="border-b border-border/30 hover:bg-transparent">
                <TableHead v-if="showIdColumn" class="h-8 w-[60px] px-3 text-left align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 bg-table-head">
                  #
                </TableHead>
                <!-- Columna Nombre si no hay attributes -->
                <TableHead
                  v-if="!hasAttributeColumns"
                  class="h-8 px-3 text-left align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 bg-table-head"
                >
                  {{ $t('nadota.nadotaName') }}
                </TableHead>
                <!-- Columnas de attributes -->
                <TableHead
                  v-for="column in columns"
                  :key="column.key"
                  class="h-8 px-3 text-left align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 bg-table-head"
                >
                  {{ $t(column.label) }}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody class="[&_tr:last-child]:border-b-0">
              <TableRow
                v-for="(item, index) in items"
                :key="item.id ?? index"
                class="group border-b border-border/30 transition-colors hover:bg-secondary/30"
                :class="{ 'opacity-50': item.deletedAt }"
              >
                <TableCell v-if="showIdColumn" class="px-3 py-2 w-[60px]">
                  <RouterLink
                    v-if="getRoute(item)"
                    :to="getRoute(item)!"
                    class="inline-flex items-center gap-1.5 text-foreground hover:text-foreground/80 transition-colors"
                  >
                    <span class="hover:underline text-xs font-medium">{{ item.id }}</span>
                    <ExternalLink class="h-3 w-3 text-primary" />
                  </RouterLink>
                  <span v-else class="text-xs font-medium text-foreground">{{ item.id }}</span>
                </TableCell>
                <!-- Columna Nombre si no hay attributes -->
                <TableCell v-if="!hasAttributeColumns" class="px-3 py-2">
                  <RouterLink
                    v-if="getRoute(item)"
                    :to="getRoute(item)!"
                    class="inline-flex items-center gap-1.5 text-foreground hover:text-foreground/80 transition-colors"
                  >
                    <span class="hover:underline">{{ getLabel(item) }}</span>
                  </RouterLink>
                  <span v-else class="text-foreground">{{ getLabel(item) }}</span>
                </TableCell>
                <!-- Columnas de attributes -->
                <TableCell
                  v-for="column in columns"
                  :key="`${item.id ?? index}-${column.key}`"
                  class="px-3 py-2 text-sm"
                >
                  <component
                    :is="getFieldComponent(column.type)"
                    :field="buildFieldConfig(column, item)"
                    :item="{ [column.key]: getAttributeValue(item, column.key) }"
                  />
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </CollapsibleContent>
    </Collapsible>

    <!-- Sin collapsible (pocos items) -->
    <div v-else-if="items.length > 0" class="space-y-1">
      <!-- Header con boton Crear -->
      <div v-if="canShowCreateButton" class="flex items-center justify-end gap-1.5 py-1">
        <RouterLink v-if="createRoute" :to="createRoute">
          <Button
            variant="outline"
            size="sm"
            class="h-6 text-[11px] font-medium gap-1 border-border/30 hover:bg-chart-2/5 hover:text-chart-2 hover:border-chart-2/30 transition-all"
          >
            <FilePlus class="h-3 w-3" />
            {{ $t('nadota.common.create') }}
          </Button>
        </RouterLink>
      </div>
      <div class="rounded-md border border-border/30 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow class="border-b border-border/30 hover:bg-transparent">
              <TableHead v-if="showIdColumn" class="h-8 w-[60px] px-3 text-left align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 bg-table-head">
                #
              </TableHead>
              <!-- Columna Nombre si no hay attributes -->
              <TableHead
                v-if="!hasAttributeColumns"
                class="h-8 px-3 text-left align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 bg-table-head"
              >
                {{ $t('nadota.nadotaName') }}
              </TableHead>
              <!-- Columnas de attributes -->
              <TableHead
                v-for="column in columns"
                :key="column.key"
                class="h-8 px-3 text-left align-middle text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70 bg-table-head"
              >
                {{ $t(column.label) }}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody class="[&_tr:last-child]:border-b-0">
            <TableRow
              v-for="(item, index) in items"
              :key="item.id ?? index"
              class="group border-b border-border/30 transition-colors hover:bg-secondary/30"
              :class="{ 'opacity-50': item.deletedAt }"
            >
              <TableCell v-if="showIdColumn" class="px-3 py-2 w-[60px]">
                <RouterLink
                  v-if="getRoute(item)"
                  :to="getRoute(item)!"
                  class="inline-flex items-center gap-1.5 text-foreground hover:text-foreground/80 transition-colors"
                >
                  <span class="hover:underline text-xs font-medium">{{ item.id }}</span>
                  <ExternalLink class="h-3 w-3 text-primary" />
                </RouterLink>
                <span v-else class="text-xs font-medium text-foreground">{{ item.id }}</span>
              </TableCell>
              <!-- Columna Nombre si no hay attributes -->
              <TableCell v-if="!hasAttributeColumns" class="px-3 py-2">
                <RouterLink
                  v-if="getRoute(item)"
                  :to="getRoute(item)!"
                  class="inline-flex items-center gap-1.5 text-foreground hover:text-foreground/80 transition-colors"
                >
                  <span class="hover:underline">{{ getLabel(item) }}</span>
                </RouterLink>
                <span v-else class="text-foreground">{{ getLabel(item) }}</span>
              </TableCell>
              <!-- Columnas de attributes -->
              <TableCell
                v-for="column in columns"
                :key="`${item.id ?? index}-${column.key}`"
                class="px-3 py-2 text-sm"
              >
                <component
                  :is="getFieldComponent(column.type)"
                  :field="buildFieldConfig(column, item)"
                  :item="{ [column.key]: getAttributeValue(item, column.key) }"
                />
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </div>
  </div>
</template>
