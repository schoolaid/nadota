# IndexView - Actions Guide

Guía completa de cómo usar actions (row actions y bulk actions) en IndexView.

## 📋 Tabla de Contenidos

- [Row Actions](#row-actions)
- [Bulk Actions](#bulk-actions)
- [Confirmaciones](#confirmaciones)
- [Permisos y Visibilidad](#permisos-y-visibilidad)
- [Loading States](#loading-states)
- [Ejemplos Completos](#ejemplos-completos)

---

## Row Actions

Actions que se ejecutan sobre un solo item a la vez. Aparecen como dropdown menu en cada fila.

### Configuración Básica

```ts
import { Edit, Trash2 } from 'lucide-vue-next'
import type { TableAction } from '@/modules/nadota'

const rowActions: TableAction[] = [
  {
    id: 'edit',
    label: 'Editar',
    icon: Edit,
    handler: (item) => {
      router.push({ name: 'resource.edit', params: { id: item.id } })
    }
  },
  {
    id: 'delete',
    label: 'Eliminar',
    icon: Trash2,
    variant: 'destructive',
    handler: async (item) => {
      await deleteResource(item.id)
    }
  }
]
```

### Con Confirmación

```ts
{
  id: 'delete',
  label: 'Eliminar',
  icon: Trash2,
  variant: 'destructive',
  confirm: {
    title: 'Eliminar recurso',
    description: '¿Estás seguro de que deseas eliminar este recurso?',
    confirmText: 'Eliminar',
    cancelText: 'Cancelar'
  },
  handler: async (item) => {
    await deleteResource(item.id)
  }
}
```

---

## Bulk Actions

Actions que se ejecutan sobre múltiples items seleccionados. Requieren `selectable: true`.

### Configuración Básica

```ts
const bulkActions: TableAction[] = [
  {
    id: 'bulk-delete',
    label: 'Eliminar seleccionados',
    icon: Trash2,
    variant: 'destructive',
    confirm: {
      title: 'Eliminar recursos',
      description: '¿Estás seguro de eliminar {count} recursos?',
      confirmText: 'Eliminar',
      cancelText: 'Cancelar'
    },
    handler: async (items) => {
      // items es un array
      await bulkDeleteResources(items.map(i => i.id))
    }
  }
]
```

### Uso en IndexView

```vue
<IndexView
  :repository="repository"
  :config="{
    columns: [...],
    selectable: true,        // ← Habilitar selección
    bulkActions: bulkActions // ← Agregar bulk actions
  }"
/>
```

---

## Confirmaciones

Una ventana, una acción: después del primer clic no hace nada más hasta que se vuelve a abrir, tampoco mientras se
cierra. Si la acción falla, la ventana sigue abierta con su botón encendido para reintentar. Vale igual para las acciones
sobre varias filas, las de la ficha y las del API.

### Configuración de Confirm

```ts
interface TableActionConfirm {
  title: string           // Título del dialog
  description: string     // Descripción/mensaje
  confirmText?: string    // Texto botón confirmar (default: "Confirmar")
  cancelText?: string     // Texto botón cancelar (default: "Cancelar")
}
```

### Ejemplos

**Simple:**
```ts
confirm: {
  title: 'Confirmar acción',
  description: '¿Estás seguro?'
}
```

**Con placeholders (bulk actions):**
```ts
confirm: {
  title: 'Eliminar recursos',
  description: '¿Estás seguro de eliminar {count} recursos?', // {count} será reemplazado
  confirmText: 'Sí, eliminar',
  cancelText: 'No, cancelar'
}
```

---

## Permisos y Visibilidad

### Visible (estático)

```ts
{
  id: 'edit',
  label: 'Editar',
  visible: true,  // Siempre visible
  handler: () => {}
}
```

### Visible (dinámico)

```ts
{
  id: 'restore',
  label: 'Restaurar',
  visible: (item) => item.deletedAt !== null, // Solo visible si está eliminado
  handler: () => {}
}
```

### Disabled (estático)

```ts
{
  id: 'publish',
  label: 'Publicar',
  disabled: true, // Siempre deshabilitado
  handler: () => {}
}
```

### Disabled (dinámico)

```ts
{
  id: 'approve',
  label: 'Aprobar',
  disabled: (item) => item.status === 'approved', // Deshabilitado si ya está aprobado
  handler: () => {}
}
```

---

## Loading States

El sistema maneja automáticamente los loading states por action.

### Cómo funciona

```ts
{
  id: 'sync',
  label: 'Sincronizar',
  handler: async (item) => {
    // Automáticamente muestra spinner mientras ejecuta
    await syncResource(item.id)

    // Automáticamente quita spinner al terminar
  }
}
```

### Múltiples actions simultáneas

El sistema puede manejar múltiples actions en loading al mismo tiempo:

```ts
// Cada action tiene su propio loading state independiente
{
  id: 'action-1',
  label: 'Acción 1',
  handler: async (item) => { /* ... */ }
},
{
  id: 'action-2',
  label: 'Acción 2',
  handler: async (item) => { /* ... */ }
}
```

---

## Ejemplos Completos

### Ejemplo 1: CRUD Completo

```vue
<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { Edit, Eye, Trash2, RefreshCw } from 'lucide-vue-next'
import type { TableAction, IndexViewConfig } from '@/modules/nadota'
import { useDeleteResource } from './composables/useDeleteResource'

const router = useRouter()
const { deleteResource } = useDeleteResource()

const rowActions = computed<TableAction[]>(() => [
  {
    id: 'view',
    label: 'Ver detalles',
    icon: Eye,
    handler: (item) => {
      router.push({ name: 'resource.show', params: { id: item.id } })
    }
  },
  {
    id: 'edit',
    label: 'Editar',
    icon: Edit,
    visible: (item) => item.permissions?.update === true,
    handler: (item) => {
      router.push({ name: 'resource.edit', params: { id: item.id } })
    }
  },
  {
    id: 'delete',
    label: 'Eliminar',
    icon: Trash2,
    variant: 'destructive',
    visible: (item) => item.permissions?.delete === true,
    confirm: {
      title: 'Eliminar recurso',
      description: '¿Estás seguro de que deseas eliminar este recurso?',
      confirmText: 'Eliminar',
      cancelText: 'Cancelar'
    },
    handler: async (item) => {
      await deleteResource(item.id)
    }
  }
])

const indexConfig = computed<IndexViewConfig>(() => ({
  columns: [...],
  rowActions: rowActions.value,
  onRowClick: (item) => {
    router.push({ name: 'resource.show', params: { id: item.id } })
  }
}))
</script>

<template>
  <IndexView :repository="repository" :config="indexConfig" />
</template>
```

### Ejemplo 2: Bulk Actions + Row Actions

```vue
<script setup lang="ts">
import { Trash2, Archive, Send } from 'lucide-vue-next'
import type { TableAction } from '@/modules/nadota'

const rowActions: TableAction[] = [
  {
    id: 'archive',
    label: 'Archivar',
    icon: Archive,
    handler: async (item) => {
      await archiveResource(item.id)
    }
  }
]

const bulkActions: TableAction[] = [
  {
    id: 'bulk-send',
    label: 'Enviar notificación',
    icon: Send,
    handler: async (items) => {
      await sendNotifications(items.map(i => i.id))
    }
  },
  {
    id: 'bulk-delete',
    label: 'Eliminar seleccionados',
    icon: Trash2,
    variant: 'destructive',
    confirm: {
      title: 'Eliminar recursos',
      description: '¿Estás seguro de eliminar {count} recursos?',
      confirmText: 'Sí, eliminar',
      cancelText: 'Cancelar'
    },
    handler: async (items) => {
      await bulkDelete(items.map(i => i.id))
    }
  }
]

const indexConfig: IndexViewConfig = {
  columns: [...],
  selectable: true,
  rowActions,
  bulkActions
}
</script>

<template>
  <IndexView :repository="repository" :config="indexConfig" />
</template>
```

### Ejemplo 3: Actions Condicionales Complejos

```vue
<script setup lang="ts">
import { Play, Pause, CheckCircle, XCircle, RefreshCw } from 'lucide-vue-next'
import type { TableAction } from '@/modules/nadota'

const rowActions: TableAction[] = [
  {
    id: 'start',
    label: 'Iniciar',
    icon: Play,
    visible: (item) => item.status === 'stopped',
    disabled: (item) => item.hasErrors,
    handler: async (item) => {
      await startProcess(item.id)
    }
  },
  {
    id: 'pause',
    label: 'Pausar',
    icon: Pause,
    visible: (item) => item.status === 'running',
    handler: async (item) => {
      await pauseProcess(item.id)
    }
  },
  {
    id: 'approve',
    label: 'Aprobar',
    icon: CheckCircle,
    variant: 'default',
    visible: (item) => item.status === 'pending',
    disabled: (item) => !item.canApprove,
    confirm: {
      title: 'Aprobar solicitud',
      description: '¿Estás seguro de aprobar esta solicitud?'
    },
    handler: async (item) => {
      await approveRequest(item.id)
    }
  },
  {
    id: 'reject',
    label: 'Rechazar',
    icon: XCircle,
    variant: 'destructive',
    visible: (item) => item.status === 'pending',
    confirm: {
      title: 'Rechazar solicitud',
      description: '¿Estás seguro de rechazar esta solicitud?'
    },
    handler: async (item) => {
      await rejectRequest(item.id)
    }
  },
  {
    id: 'retry',
    label: 'Reintentar',
    icon: RefreshCw,
    visible: (item) => item.status === 'failed',
    handler: async (item) => {
      await retryProcess(item.id)
    }
  }
]
</script>
```

---

## Arquitectura Interna

### Composables

- **`useIndexActions`**: Maneja ejecución, confirmaciones, loading states
- **`useIndexSelection`**: Maneja selección múltiple para bulk actions
- **`useIndexSort`**: Maneja ordenamiento (independiente de actions)

### Componentes

- **`IndexTableActions.vue`**: Dropdown menu de row actions
- **`IndexBulkActions.vue`**: Barra sticky con bulk actions
- **`IndexActionConfirmDialog.vue`**: Dialog de confirmación

### Flujo de Ejecución

```
User clicks action
      ↓
Action has confirm?
      ↓ Yes
Show confirmation dialog
      ↓ User confirms
Execute handler (with loading state)
      ↓
Handle success/error
      ↓
Update UI
```

---

## Tips y Best Practices

1. **Usa variant='destructive'** para actions peligrosas (delete, reject, etc.)
2. **Siempre usa confirm** para actions destructivas
3. **Usa funciones dinámicas** para `visible` y `disabled` cuando dependan del item
4. **Handlers async**: Siempre retorna Promise para loading states automáticos
5. **IDs únicos**: Cada action debe tener un ID único
6. **Icons opcionales**: Mejoran UX pero no son obligatorios
7. **Bulk actions**: Diseña el handler para recibir array de items

---

## TypeScript Interfaces

```ts
interface TableAction {
  id: string
  label: string
  icon?: Component
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link'
  visible?: boolean | ((item: any) => boolean)
  disabled?: boolean | ((item: any) => boolean)
  handler: (item: any) => void | Promise<void>
  confirm?: {
    title: string
    description: string
    confirmText?: string
    cancelText?: string
  }
}
```
