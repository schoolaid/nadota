# Composables para ResourceIndex

Esta carpeta contiene todos los composables relacionados con la vista Index de Resources. Está organizada para facilitar el mantenimiento y la extensión futura.

## 📁 Estructura

```
index-view/
├── useResourceIndexRepository.ts    # Repository de Nadota (reactivo)
├── useResourceIndexConfig.ts        # Configuración completa del IndexView
├── useResourceIndexActions.ts       # Row actions (ver, editar, eliminar, etc.)
├── useResourceIndexBulkActions.ts   # Bulk actions (acciones sobre múltiples items)
├── useResourceIndexFilters.ts       # Configuración de filtros dinámicos (próximamente)
├── index.ts                          # Exportaciones centralizadas
└── README.md                         # Esta documentación
```

## 🎯 Composables

### `useResourceIndexRepository`

Obtiene el repository de Nadota para el IndexView. Es reactivo y se actualiza automáticamente cuando cambia el `resourceName` en la ruta.

```ts
const { repository, resourceName } = useResourceIndexRepository()
```

**Características:**
- ✅ Reactivo a cambios de ruta
- ✅ Soporta resourceName manual o desde la ruta
- ✅ Type-safe con TypeScript

### `useResourceIndexConfig`

Configuración completa del IndexView que combina:
- Columnas (adaptadas desde fields legacy)
- Row actions
- Bulk actions
- Handlers (onRowClick, etc.)
- Configuración de UI

```ts
const { indexConfig } = useResourceIndexConfig()
```

**Características:**
- ✅ Combina todas las configuraciones necesarias
- ✅ Type-safe con `IndexViewConfig<Resource>`
- ✅ Reactivo a cambios en fields y actions

### `useResourceIndexActions`

Define las acciones disponibles para cada fila de la tabla:
- Ver detalles
- Editar
- Eliminar (soft delete)
- Restaurar (si está eliminado)
- Eliminar permanentemente

```ts
const { rowActions } = useResourceIndexActions()
```

**Características:**
- ✅ Visibilidad condicional basada en permisos
- ✅ Confirmaciones para acciones destructivas
- ✅ Integración con mutations (destroy, restore, forceDelete)

### `useResourceIndexBulkActions`

Define las acciones disponibles para múltiples items seleccionados.

```ts
const { bulkActions } = useResourceIndexBulkActions()
```

**Características:**
- ✅ Ejecuta acciones sobre arrays de items
- ✅ Extensible para agregar más acciones (bulk delete, export, etc.)

### `useResourceIndexFilters` (Próximamente)

Configurará los filtros dinámicos usando el sistema `DynamicFilters`.

```ts
const { filterConfig, filters, applyFilters } = useResourceIndexFilters()
```

**Características:**
- ✅ Adapta `ResourceFilter[]` a `DynamicFiltersConfig`
- ✅ Conecta filtros con el prop `params` del IndexView
- ✅ Soporta todos los tipos de filtros dinámicos

## 📝 Uso en ResourceIndex.vue

```vue
<script setup lang="ts">
import {
  useResourceIndexRepository,
  useResourceIndexConfig
} from '@/modules/resources/composables/index-view'

// Repository reactivo
const { repository } = useResourceIndexRepository()

// Configuración completa
const { indexConfig } = useResourceIndexConfig()
</script>

<template>
  <IndexView
    :repository="repository"
    :config="indexConfig"
  />
</template>
```

## 🔄 Flujo de Datos

```
ResourceIndex.vue
    ↓
useResourceIndexRepository() → Repository (Nadota)
    ↓
useResourceIndexConfig()
    ├── useResourceIndexActions() → Row Actions
    ├── useResourceIndexBulkActions() → Bulk Actions
    └── adaptResourceFieldsToColumns() → Columns
    ↓
IndexView (Nadota)
    ↓
API
```

## 🚀 Extensibilidad

### Agregar una nueva Row Action

1. Edita `useResourceIndexActions.ts`:

```ts
const rowActions = computed<TableAction<Resource>[]>(() => {
  return [
    // ... acciones existentes
    {
      id: 'custom-action',
      label: 'Acción Personalizada',
      icon: CustomIcon,
      visible: (item) => item.permissions?.custom === true,
      handler: async (item) => {
        // Tu lógica aquí
      }
    }
  ]
})
```

### Agregar una nueva Bulk Action

1. Edita `useResourceIndexBulkActions.ts`:

```ts
const bulkActions = computed<TableAction<Resource>[]>(() => {
  return [
    // ... acciones existentes
    {
      id: 'bulk-export',
      label: 'Exportar seleccionados',
      icon: Download,
      handler: async (items: Resource[]) => {
        // Tu lógica aquí
      }
    }
  ]
})
```

### Agregar Filtros Dinámicos

1. Crea `useResourceIndexFilters.ts` (próximamente)
2. Adapta `ResourceFilter[]` a `DynamicFiltersConfig`
3. Conecta con el prop `params` del IndexView

## 📚 Referencias

- [Nadota IndexView](../../../../nadota/views/INDEX_VIEW_USAGE.md)
- [DynamicFilters](../../../../shared/components/dynamic-filters/README.md)
- [ResourceFieldAdapter](../../../utils/resourceFieldAdapter.ts)

