# IndexView - Guía de Uso

Vista pre-construida para mostrar tablas de datos con paginación, ordenamiento y auto-carga de fields.

## Características

- ✅ Auto-carga de componentes de field según tipo
- ✅ Ordenamiento por columna (sortable)
- ✅ Paginación integrada con `usePagination`
- ✅ Loading states (skeleton)
- ✅ Empty state personalizable
- ✅ Header sticky
- ✅ Type-safe con genéricos
- ✅ Click en filas
- ⏳ Acciones por fila (pendiente)
- ⏳ Selección múltiple (pendiente)

## Uso Básico

```vue
<script setup lang="ts">
import { IndexView } from '@/modules/nadota'
import { FieldType } from '@/modules/nadota/types/FieldType'
import type { IndexViewConfig } from '@/modules/nadota/types/IndexViewConfig'
import { ApiStudentRepository } from '@/modules/students/infrastructure/ApiStudentRepository'
import { useRouter } from 'vue-router'

const router = useRouter()

// Configuración de la vista
const config: IndexViewConfig = {
  columns: [
    {
      id: '1',
      key: 'name',
      label: 'Nombre',
      type: FieldType.TEXT,
      sortable: true
    },
    {
      id: '2',
      key: 'email',
      label: 'Email',
      type: FieldType.EMAIL,
      sortable: true
    },
    {
      id: '3',
      key: 'age',
      label: 'Edad',
      type: FieldType.NUMBER,
      sortable: true,
      align: 'right'
    },
    {
      id: '4',
      key: 'active',
      label: 'Activo',
      type: FieldType.BOOLEAN,
      sortable: false
    },
    {
      id: '5',
      key: 'created_at',
      label: 'Creado',
      type: FieldType.DATETIME,
      sortable: true
    }
  ],

  // Handler cuando se hace click en una fila
  onRowClick: (student) => {
    router.push({ name: 'students.show', params: { id: student.id } })
  },

  // Mensaje cuando no hay datos
  emptyMessage: 'No se encontraron estudiantes',

  // Ordenamiento inicial
  initialSort: {
    key: 'name',
    direction: 'asc'
  }
}
</script>

<template>
  <div class="h-full">
    <IndexView
      :repository="ApiStudentRepository"
      :config="config"
    />
  </div>
</template>
```

## Configuración Completa

```vue
<script setup lang="ts">
import { ref, computed } from 'vue'
import { IndexView } from '@/modules/nadota'
import { FieldType } from '@/modules/nadota/types/FieldType'
import type { IndexViewConfig } from '@/modules/nadota/types/IndexViewConfig'
import { ApiStudentRepository } from '@/modules/students/infrastructure/ApiStudentRepository'

// Filtros reactivos
const filters = ref({
  search: '',
  grade: null,
  active: true
})

// Configuración reactiva
const config = computed<IndexViewConfig>(() => ({
  columns: [
    {
      id: '1',
      key: 'id',
      label: 'ID',
      type: FieldType.NUMBER,
      sortable: true,
      width: '80px',
      align: 'right'
    },
    {
      id: '2',
      key: 'name',
      label: 'Nombre Completo',
      type: FieldType.TEXT,
      sortable: true,
      className: 'font-medium'
    },
    {
      id: '3',
      key: 'email',
      label: 'Email',
      type: FieldType.EMAIL,
      sortable: true
    },
    {
      id: '4',
      key: 'grade',
      label: 'Grado',
      type: FieldType.BELONGS_TO,
      sortable: false,
      relation: {
        resource: 'grades',
        keyAttribute: 'id',
        labelAttribute: 'name'
      }
    },
    {
      id: '5',
      key: 'tuition',
      label: 'Matrícula',
      type: FieldType.CURRENCY,
      sortable: true,
      align: 'right',
      componentProps: {
        currency: '€'
      }
    },
    {
      id: '6',
      key: 'active',
      label: 'Estado',
      type: FieldType.BOOLEAN,
      sortable: false
    }
  ],

  // Acciones por fila (próximamente)
  rowActions: [],

  // Handler de click
  onRowClick: (student) => {
    console.log('Clicked student:', student)
  },

  // Paginación
  showPagination: true,

  // Ordenamiento inicial
  initialSort: {
    key: 'name',
    direction: 'asc'
  },

  // Empty state
  emptyMessage: 'No se encontraron estudiantes con los filtros aplicados',

  // UI
  stickyHeader: true,
  showLoader: true,
  maxHeight: 'calc(100vh - 200px)'
}))
</script>

<template>
  <div class="h-full">
    <!-- Filtros (opcional) -->
    <div class="p-4 border-b">
      <input
        v-model="filters.search"
        type="text"
        placeholder="Buscar..."
        class="px-3 py-2 border rounded"
      />
    </div>

    <!-- Tabla -->
    <IndexView
      :repository="ApiStudentRepository"
      :config="config"
      :params="filters"
    />
  </div>
</template>
```

## Con Configuración desde Backend (Adaptador)

```vue
<script setup lang="ts">
import { ref, computed } from 'vue'
import { IndexView } from '@/modules/nadota'
import { FieldType } from '@/modules/nadota/types/FieldType'
import type { IndexViewConfig, ColumnConfig } from '@/modules/nadota/types/IndexViewConfig'
import { ApiResourceRepository } from '@/modules/resources/infrastructure/ApiResourceRepository'
import type { ResourceField } from '@/modules/resources/interfaces/ResourceField'

// Supongamos que el backend retorna esta configuración
const fieldsFromBackend = ref<ResourceField[]>([
  {
    id: '1',
    key: 'name',
    label: 'Nombre',
    type: 'text',
    sortable: true,
    showOnIndex: true
    // ... más propiedades
  },
  {
    id: '2',
    key: 'email',
    label: 'Email',
    type: 'email',
    sortable: true,
    showOnIndex: true
  }
])

/**
 * Adapter: Convierte ResourceField (legacy) a ColumnConfig (Nadota)
 */
function adaptToColumnConfig(field: ResourceField): ColumnConfig {
  // Mapeo de tipos legacy a Nadota
  const typeMap: Record<string, FieldType> = {
    'text': FieldType.TEXT,
    'email': FieldType.EMAIL,
    'number': FieldType.NUMBER,
    'datetime': FieldType.DATETIME,
    'belongsTo': FieldType.BELONGS_TO,
    // ... más mapeos
  }

  return {
    id: field.id,
    key: field.key,
    label: field.label,
    type: typeMap[field.type] || FieldType.TEXT,
    sortable: field.sortable,
    componentProps: field.props
  }
}

// Configuración adaptada
const config = computed<IndexViewConfig>(() => ({
  columns: fieldsFromBackend.value
    .filter(f => f.showOnIndex)
    .map(adaptToColumnConfig),

  onRowClick: (item) => {
    console.log('Click:', item)
  },

  emptyMessage: 'No se encontraron recursos'
}))
</script>

<template>
  <IndexView
    :repository="ApiResourceRepository"
    :config="config"
  />
</template>
```

## Props

### `repository` (required)
Repository que implementa `index`, `queryKey` y `modelKey`.

### `config` (required)
Configuración de la vista. Puede ser reactiva (`ref` o `computed`).

### `params` (optional)
Parámetros adicionales para la query. Reactivos.

```ts
const params = ref({
  search: 'john',
  active: true,
  grade: 10
})
```

## IndexViewConfig

```ts
interface IndexViewConfig {
  // Columnas a mostrar
  columns: ColumnConfig[]

  // Handler de click en fila
  onRowClick?: (item: any) => void

  // Paginación
  showPagination?: boolean  // default: true

  // Ordenamiento
  sortable?: boolean  // default: true
  initialSort?: { key: string; direction: 'asc' | 'desc' }

  // UI
  stickyHeader?: boolean  // default: true
  showLoader?: boolean  // default: true
  maxHeight?: string

  // Empty state
  emptyMessage?: string
  emptyComponent?: Component

  // Acciones (próximamente)
  rowActions?: TableAction[]
  bulkActions?: TableAction[]
  selectable?: boolean
}
```

## ColumnConfig

```ts
interface ColumnConfig extends FieldConfig {
  // Ancho de columna
  width?: string | number

  // Clase CSS adicional
  className?: string

  // Alineación
  align?: 'left' | 'center' | 'right'

  // Sticky (próximamente)
  sticky?: boolean
}
```

## Ordenamiento

El ordenamiento se maneja automáticamente:

1. Click en header de columna → cambia orden
2. Parámetros `sortBy` y `sortOrder` se agregan a la query
3. El backend debe soportar estos parámetros

```ts
// Configuración inicial
{
  initialSort: {
    key: 'created_at',
    direction: 'desc'
  }
}

// Genera request: ?sortBy=created_at&sortOrder=desc
```

## Paginación

La paginación está integrada con `usePagination`:

1. Usa `repository.modelKey()` como clave
2. Sincroniza automáticamente el estado
3. Componente `PaginationApp` se renderiza al final

## Ejemplo Completo: Migración desde ResourceIndex

```vue
<!-- ANTES (ResourceIndex legacy) -->
<template>
  <ResourceData />
  <PaginationApp :master-key="resourceKey" />
</template>

<!-- DESPUÉS (IndexView Nadota) -->
<script setup lang="ts">
import { IndexView, FieldType } from '@/modules/nadota'
import { ApiResourceRepository } from '@/modules/resources/infrastructure/ApiResourceRepository'

const config = {
  columns: [
    { id: '1', key: 'name', label: 'Nombre', type: FieldType.TEXT, sortable: true },
    { id: '2', key: 'email', label: 'Email', type: FieldType.EMAIL, sortable: true }
  ]
}
</script>

<template>
  <IndexView :repository="ApiResourceRepository" :config="config" />
</template>
```

## Próximas Funcionalidades

- [ ] Acciones por fila (editar, eliminar, etc.)
- [ ] Selección múltiple
- [ ] Bulk actions
- [ ] Columnas sticky
- [ ] Redimensionar columnas
- [ ] Exportar datos
- [ ] Personalización de cells (slots)
