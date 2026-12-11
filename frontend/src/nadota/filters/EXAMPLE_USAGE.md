# Ejemplo de Uso Completo - DynamicFilters

Este archivo muestra un ejemplo completo y real de cómo usar el componente `DynamicFilters`.

## Ejemplo: Sistema de Filtros para Notificaciones

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { DynamicFilters, type DynamicFiltersConfig, type FiltersObject } from '@/modules/nadota/filters'
import { Bell, BellOff, CheckCircle2, Clock } from 'lucide-vue-next'

// ======================================
// 1. DEFINIR LA INTERFAZ DE FILTROS
// ======================================
interface NotificationFilters {
  // Filtros rápidos (externos)
  search?: string
  statusTags?: number[]
  dateFrom?: any
  dateTo?: any
  type?: string

  // Filtros avanzados (dropdown)
  priority?: string
  userId?: number
  isRead?: boolean
  categoryId?: number
}

// ======================================
// 2. INICIALIZAR EL OBJETO DE FILTROS
// ======================================
const filters = ref<FiltersObject>({
  search: '',
  statusTags: [],
  dateFrom: undefined,
  dateTo: undefined,
  type: undefined,
  priority: undefined,
  userId: undefined,
  isRead: undefined,
  categoryId: undefined
})

// ======================================
// 3. CONFIGURAR LOS FILTROS DINÁMICOS
// ======================================
const filterConfig: DynamicFiltersConfig = {
  // Modo: 'auto' aplica al cambiar, 'manual' requiere botón
  applyMode: 'auto',

  // Textos personalizados
  clearButtonText: 'Limpiar Filtros',
  advancedFiltersTitle: 'Filtros Avanzados',

  // Definición de campos
  fields: [
    // ===================================
    // FILTROS RÁPIDOS (location: 'quick')
    // ===================================
    {
      key: 'search',
      type: 'text',
      label: 'Buscar',
      placeholder: 'Buscar notificaciones...',
      location: 'quick',
      clearable: true,
      maxLength: 100
    },
    {
      key: 'statusTags',
      type: 'tags',
      label: 'Estado',
      location: 'quick',
      options: [
        {
          label: 'No Leídas',
          value: 0,
          icon: BellOff,
          color: 'bg-yellow-100 text-yellow-800 border-yellow-200'
        },
        {
          label: 'Leídas',
          value: 1,
          icon: Bell,
          color: 'bg-blue-100 text-blue-800 border-blue-200'
        },
        {
          label: 'Importantes',
          value: 2,
          icon: CheckCircle2,
          color: 'bg-red-100 text-red-800 border-red-200'
        }
      ]
    },
    {
      key: 'dateRange',
      type: 'dateRange',
      label: 'Rango de Fechas',
      keyFrom: 'dateFrom',
      keyTo: 'dateTo',
      labelFrom: 'Desde',
      labelTo: 'Hasta',
      location: 'quick',
      clearable: true
    },
    {
      key: 'type',
      type: 'toggle',
      label: 'Tipo',
      location: 'quick',
      multiple: false,
      options: [
        { label: 'Sistema', value: 'system', icon: Bell },
        { label: 'Usuario', value: 'user', icon: Clock }
      ]
    },

    // ===================================
    // FILTROS AVANZADOS (location: 'advanced')
    // ===================================
    {
      key: 'priority',
      type: 'select',
      label: 'Prioridad',
      placeholder: 'Seleccionar prioridad',
      location: 'advanced',
      clearable: true,
      options: [
        { label: 'Alta', value: 'high' },
        { label: 'Media', value: 'medium' },
        { label: 'Baja', value: 'low' }
      ]
    },
    {
      key: 'userId',
      type: 'selectMeilisearch',
      label: 'Usuario',
      placeholder: 'Buscar usuario',
      location: 'advanced',
      indexName: 'user',
      labelField: 'full_name',
      valueField: 'id',
      searchPlaceholder: 'Buscar por nombre...',
      clearable: true
    },
    {
      key: 'categoryId',
      type: 'selectAsync',
      label: 'Categoría',
      placeholder: 'Seleccionar categoría',
      location: 'advanced',
      optionsUrl: '/api/select/notification-categories',
      searchPlaceholder: 'Buscar categoría...',
      clearable: true
    },
    {
      key: 'isRead',
      type: 'checkbox',
      label: 'Solo no leídas',
      description: 'Mostrar únicamente notificaciones no leídas',
      location: 'advanced'
    }
  ]
}

// ======================================
// 4. HANDLERS DE EVENTOS
// ======================================
const handleApply = () => {
  console.log('🔍 Aplicando filtros:', filters.value)

  // Aquí ejecutarías tu lógica de búsqueda
  // Por ejemplo, llamar a un API:
  /*
  const response = await fetch('/api/notifications', {
    method: 'POST',
    body: JSON.stringify(filters.value)
  })
  const notifications = await response.json()
  */
}

const handleClear = () => {
  console.log('🧹 Filtros limpiados')

  // Puedes ejecutar lógica adicional al limpiar
  // Por ejemplo, cargar todas las notificaciones sin filtros
}

// ======================================
// 5. EJEMPLO: OBSERVAR CAMBIOS EN FILTROS
// ======================================
import { watch } from 'vue'

watch(filters, (newFilters) => {
  console.log('📊 Filtros actualizados:', newFilters)

  // Si estás en modo 'auto', aquí ya se habría llamado handleApply
  // Puedes hacer lógica adicional si lo necesitas
}, { deep: true })
</script>

<template>
  <div class="space-y-4">
    <!-- ======================================
         ENCABEZADO
         ====================================== -->
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold">Notificaciones</h1>
        <p class="text-sm text-muted-foreground">
          Gestiona y filtra tus notificaciones
        </p>
      </div>

      <button class="btn-primary">
        Nueva Notificación
      </button>
    </div>

    <!-- ======================================
         COMPONENTE DYNAMIC FILTERS
         ====================================== -->
    <DynamicFilters
      :config="filterConfig"
      v-model:filters="filters"
      @apply="handleApply"
      @clear="handleClear"
    >
      <!-- Slot: Quick Filters Adicionales -->
      <template #quick-filters>
        <!-- Puedes agregar filtros personalizados aquí -->
        <input
          type="number"
          placeholder="ID"
          class="h-8 w-[100px] rounded-md border border-input bg-background px-3 text-xs"
        />
      </template>

      <!-- Slot: Acciones Adicionales -->
      <template #actions>
        <button class="btn-secondary h-8 text-xs">
          Exportar CSV
        </button>
        <button class="btn-secondary h-8 text-xs">
          Marcar todas como leídas
        </button>
      </template>
    </DynamicFilters>

    <!-- ======================================
         CONTENIDO (Tabla, Cards, etc.)
         ====================================== -->
    <div class="rounded-lg border p-4">
      <p class="text-sm text-muted-foreground">
        Aquí iría tu tabla o lista de notificaciones filtradas
      </p>
      <pre class="mt-4 text-xs">{{ filters }}</pre>
    </div>
  </div>
</template>

<style scoped>
/* Estilos adicionales si los necesitas */
</style>
```

## Ejemplo 2: Búsqueda en Tiempo Real con Debounce

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { DynamicFilters, type DynamicFiltersConfig, type FiltersObject } from '@/modules/nadota/filters'

const filters = ref<FiltersObject>({
  search: '',
  category: undefined
})

const filterConfig: DynamicFiltersConfig = {
  applyMode: 'auto',

  /**
   * 🚀 DEBOUNCE: Espera 500ms después del último cambio
   * antes de aplicar los filtros. Esto evita hacer múltiples
   * peticiones al servidor mientras el usuario escribe.
   */
  debounceTime: 500,

  // No mostrar botones para una UI más limpia
  showApplyButton: false,
  showClearButton: true,

  fields: [
    {
      key: 'search',
      type: 'text',
      label: 'Buscar',
      placeholder: 'Buscar productos...',
      location: 'quick',
      clearable: true
    },
    {
      key: 'category',
      type: 'selectAsync',
      label: 'Categoría',
      location: 'quick',
      optionsUrl: '/api/select/categories',
      clearable: true
    }
  ]
}

const handleApply = async () => {
  console.log('🔍 Buscando con debounce:', filters.value.search)

  // Ejemplo: Llamada a API
  // Se ejecuta 500ms después de que el usuario deja de escribir
  const response = await fetch(`/api/products?search=${filters.value.search}`)
  const products = await response.json()
  console.log('✅ Productos encontrados:', products)
}
</script>

<template>
  <div>
    <h2>Búsqueda de Productos</h2>

    <DynamicFilters
      :config="filterConfig"
      v-model:filters="filters"
      @apply="handleApply"
    />

    <!-- Mostrar indicador mientras espera el debounce -->
    <p class="text-xs text-muted-foreground mt-2">
      💡 Tip: El sistema espera 500ms después de tu última modificación antes de buscar
    </p>
  </div>
</template>
```

**Beneficios del Debounce**:
- ✅ Si el usuario escribe "producto" (8 letras):
  - **Sin debounce**: 8 peticiones al servidor 😱
  - **Con debounce**: 1 petición al servidor 🎉
- ✅ Mejor rendimiento
- ✅ Menos carga en el servidor
- ✅ Mejor experiencia de usuario

---

## Ejemplo 3: Modo Manual (con Botón Aplicar)

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { DynamicFilters, type DynamicFiltersConfig, type FiltersObject } from '@/modules/nadota/filters'

const filters = ref<FiltersObject>({
  name: '',
  gradeId: undefined,
  status: undefined
})

const filterConfig: DynamicFiltersConfig = {
  // Modo MANUAL: requiere hacer clic en "Aplicar"
  applyMode: 'manual',

  // Personalización de botones
  showApplyButton: true,
  showClearButton: true,
  applyButtonText: 'Buscar Estudiantes',
  clearButtonText: 'Resetear',

  fields: [
    {
      key: 'name',
      type: 'text',
      label: 'Nombre',
      placeholder: 'Buscar por nombre...',
      location: 'quick',
      clearable: true
    },
    {
      key: 'gradeId',
      type: 'selectAsync',
      label: 'Grado',
      placeholder: 'Seleccionar grado',
      location: 'quick',
      optionsUrl: '/api/select/grades',
      clearable: true
    },
    {
      key: 'status',
      type: 'select',
      label: 'Estado',
      placeholder: 'Todos',
      location: 'advanced',
      clearable: true,
      options: [
        { label: 'Activo', value: 1 },
        { label: 'Inactivo', value: 0 }
      ]
    }
  ]
}

const handleApply = async () => {
  console.log('🔍 Buscando con filtros:', filters.value)

  // Ejemplo: Llamada a API
  try {
    const queryParams = new URLSearchParams()

    if (filters.value.name) queryParams.append('name', filters.value.name)
    if (filters.value.gradeId) queryParams.append('grade_id', filters.value.gradeId)
    if (filters.value.status !== undefined) queryParams.append('status', filters.value.status)

    const response = await fetch(`/api/students?${queryParams.toString()}`)
    const students = await response.json()

    console.log('✅ Estudiantes encontrados:', students)
  } catch (error) {
    console.error('❌ Error al buscar:', error)
  }
}

const handleClear = () => {
  console.log('🧹 Limpiando filtros y resultados')
  // Puedes limpiar resultados de búsqueda aquí
}
</script>

<template>
  <DynamicFilters
    :config="filterConfig"
    v-model:filters="filters"
    @apply="handleApply"
    @clear="handleClear"
  />
</template>
```

## Ejemplo 3: Con Validación

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { DynamicFilters, type DynamicFiltersConfig, type FiltersObject, validateAllFields } from '@/modules/nadota/filters'

const filters = ref<FiltersObject>({
  email: '',
  age: undefined,
  startDate: undefined
})

const filterConfig: DynamicFiltersConfig = {
  applyMode: 'manual',
  fields: [
    {
      key: 'email',
      type: 'text',
      label: 'Email',
      placeholder: 'email@ejemplo.com',
      location: 'quick',
      required: true,  // Campo requerido
      validate: (value) => {
        // Validación personalizada
        if (!value || !value.includes('@')) {
          return 'Debe ingresar un email válido'
        }
        return true
      }
    },
    {
      key: 'age',
      type: 'number',
      label: 'Edad',
      placeholder: 'Edad mínima',
      location: 'quick',
      min: 0,
      max: 120,
      required: true
    },
    {
      key: 'startDate',
      type: 'date',
      label: 'Fecha de Inicio',
      location: 'advanced',
      required: true
    }
  ]
}

const handleApply = () => {
  // Validar antes de aplicar
  const errors = validateAllFields(filters.value, filterConfig.fields)

  if (Object.keys(errors).length > 0) {
    console.error('❌ Errores de validación:', errors)
    alert(`Por favor corrija los siguientes errores:\n${Object.values(errors).join('\n')}`)
    return
  }

  console.log('✅ Filtros válidos, aplicando:', filters.value)
  // Continuar con la búsqueda
}
</script>

<template>
  <DynamicFilters
    :config="filterConfig"
    v-model:filters="filters"
    @apply="handleApply"
  />
</template>
```

## Tips de Uso

### 1. Organiza los Filtros Estratégicamente

- **Quick Filters**: Filtros más usados y simples
- **Advanced Filters**: Filtros opcionales o complejos

### 2. Usa el Modo Correcto

- **Auto**: Para filtros simples y rápidos
- **Manual**: Para búsquedas costosas o que requieren múltiples filtros

### 3. Aprovecha los Slots

```vue
<DynamicFilters :config="config" v-model:filters="filters">
  <!-- Agrega un header personalizado -->
  <template #header>
    <h2>Mis Filtros</h2>
  </template>

  <!-- Agrega filtros custom -->
  <template #quick-filters>
    <CustomFilter v-model="customValue" />
  </template>

  <!-- Agrega acciones custom -->
  <template #actions>
    <button @click="exportData">Exportar</button>
  </template>
</DynamicFilters>
```

### 4. Optimiza con Debounce (para modo auto)

```typescript
import { debounce } from 'lodash-es'

const handleApply = debounce(() => {
  console.log('Aplicando filtros con debounce')
  // Tu lógica de búsqueda
}, 500) // Espera 500ms después del último cambio
```

### 5. Integra con TanStack Query

```typescript
import { useQuery } from '@tanstack/vue-query'

const { data: notifications, refetch } = useQuery({
  queryKey: ['notifications', filters],
  queryFn: () => fetchNotifications(filters.value)
})

const handleApply = () => {
  refetch()
}
```

## Comparación: Antes vs Después

### Antes (Componente Específico)

```vue
<!-- PermissionFilters.vue - Específico para permisos -->
<PermissionFilters
  :filters="filters"
  :config="{ showStatusFilter: true, showDateRange: true }"
  @update:filters="handleUpdate"
  @apply="handleApply"
/>
```

### Después (Dinámico y Reutilizable)

```vue
<!-- Funciona para CUALQUIER módulo -->
<DynamicFilters
  :config="{
    applyMode: 'auto',
    fields: [
      { key: 'status', type: 'tags', location: 'quick', ... },
      { key: 'dateRange', type: 'dateRange', location: 'quick', ... }
    ]
  }"
  v-model:filters="filters"
  @apply="handleApply"
/>
```

**Ventajas:**
- ✅ Un solo componente para todos los módulos
- ✅ Configuración declarativa
- ✅ Totalmente tipado
- ✅ Fácil de mantener y extender
- ✅ Consistencia en toda la aplicación
