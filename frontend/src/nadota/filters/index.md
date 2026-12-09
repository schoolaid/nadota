# DynamicFilters - Referencia Rápida

> Sistema de filtros dinámicos y configurables para Vue 3 + TypeScript

## 📚 Documentación Completa

- **[README.md](./README.md)** - Documentación completa con ejemplos
- **[ARCHITECTURE.md](./ARCHITECTURE.md)** - Análisis de arquitectura y mejoras
- **[Playground](../../../playground/)** - Ejemplos interactivos en vivo

---

## 🎯 Uso Rápido

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { DynamicFilters } from '@/modules/nadota/filters'
import type { DynamicFiltersConfig, FiltersObject } from '@/modules/nadota/filters'

const filters = ref<FiltersObject>({})

const config: DynamicFiltersConfig = {
  applyMode: 'auto',
  debounceTime: 500,
  fields: [
    {
      key: 'search',
      type: 'text',
      label: 'Buscar',
      location: 'quick'
    }
  ]
}
</script>

<template>
  <DynamicFilters
    v-model:filters="filters"
    :config="config"
    @apply="handleApply"
  />
</template>
```

---

## 🔧 Configuración General

### ApplyMode

| Modo | Descripción | Uso Recomendado |
|------|-------------|-----------------|
| `auto` | Aplica filtros automáticamente al cambiar | Búsquedas en tiempo real |
| `manual` | Requiere clic en botón "Aplicar" | Formularios complejos |

### Propiedades de Configuración

```typescript
interface DynamicFiltersConfig {
  // Modo de aplicación
  applyMode?: 'auto' | 'manual'

  // Tiempo de espera antes de aplicar (modo auto)
  debounceTime?: number // en milisegundos

  // Control de botones
  showApplyButton?: boolean
  showClearButton?: boolean
  applyOnClear?: boolean

  // Textos personalizados
  applyButtonText?: string
  clearButtonText?: string
  advancedFiltersTitle?: string

  // Visual
  showActiveFiltersCount?: boolean
  containerClass?: string
  quickFiltersClass?: string

  // Campos
  fields: FilterFieldConfig[]
}
```

---

## 📋 Tipos de Filtros Disponibles

### 1. Text (Texto)

```typescript
{
  key: 'search',
  type: 'text',
  label: 'Buscar',
  placeholder: 'Escribe para buscar...',
  location: 'quick',
  clearable: true,
  maxLength: 100,
  minLength: 3
}
```

**Propiedades:**
- `maxLength?: number` - Longitud máxima
- `minLength?: number` - Longitud mínima
- `clearable?: boolean` - Mostrar botón de limpiar

---

### 2. Number (Número)

```typescript
{
  key: 'age',
  type: 'number',
  label: 'Edad',
  location: 'quick',
  min: 0,
  max: 100,
  step: 1,
  clearable: true
}
```

**Propiedades:**
- `min?: number` - Valor mínimo
- `max?: number` - Valor máximo
- `step?: number` - Incremento/decremento

---

### 3. Date (Fecha única)

```typescript
{
  key: 'birthdate',
  type: 'date',
  label: 'Fecha de Nacimiento',
  location: 'quick',
  outputFormat: 'iso', // "2025-11-18"
  clearable: true
}
```

**Propiedades:**
- `minDate?: DateValue` - Fecha mínima
- `maxDate?: DateValue` - Fecha máxima
- `outputFormat?: 'object' | 'iso' | 'YYYY-MM-DD' | 'datetime-local'`

**Formato de Salida:**
- `'object'` (default): `CalendarDate { year: 2025, month: 11, day: 18 }`
- `'iso'` o `'YYYY-MM-DD'`: `"2025-11-18"`
- `'datetime-local'`: `"2025-11-18T00:00"`

---

### 4. DateRange (Rango de fechas)

```typescript
{
  key: 'dateRange', // key del campo (no se usa directamente)
  type: 'dateRange',
  label: 'Período',
  location: 'quick',
  keyFrom: 'dateFrom', // key real para fecha desde
  keyTo: 'dateTo',     // key real para fecha hasta
  labelFrom: 'Desde',
  labelTo: 'Hasta',
  outputFormat: 'iso',
  clearable: true
}
```

**Propiedades:**
- `keyFrom: string` - Clave para fecha inicio
- `keyTo: string` - Clave para fecha fin
- `labelFrom?: string` - Label del campo "desde"
- `labelTo?: string` - Label del campo "hasta"

**⚠️ Importante:** El objeto de filtros usará `keyFrom` y `keyTo`, no `key`:
```typescript
{
  dateFrom: '2025-11-01',
  dateTo: '2025-11-18'
}
```

---

### 5. DateTime (Fecha y hora)

```typescript
{
  key: 'appointmentTime',
  type: 'datetime',
  label: 'Hora de Cita',
  location: 'advanced',
  outputFormat: 'datetime-local',
  clearable: true
}
```

**Formato de Salida:**
- `'datetime-local'` (default): `"2025-11-18T14:30"`
- `'iso'`: `"2025-11-18"`

---

### 6. Select (Select simple)

```typescript
{
  key: 'status',
  type: 'select',
  label: 'Estado',
  placeholder: 'Selecciona un estado',
  location: 'quick',
  clearable: true,
  options: [
    { label: 'Activo', value: 1 },
    { label: 'Inactivo', value: 0 }
  ]
}
```

**Propiedades:**
- `options: SelectOption[]` - Opciones estáticas
- `clearable?: boolean` - Permitir limpiar selección

---

### 7. SelectAsync (Select con carga asíncrona)

```typescript
{
  key: 'gradeId',
  type: 'selectAsync',
  label: 'Grado',
  placeholder: 'Selecciona un grado',
  location: 'quick',
  optionsUrl: '/api/select/grades',
  clearable: true,
  searchPlaceholder: 'Buscar grado...'
}
```

**Propiedades:**
- `optionsUrl: string` - URL para cargar opciones
- `searchPlaceholder?: string` - Placeholder del buscador
- `dependsOn?: string` - Campo del cual depende (ver Cascada)
- `filterParam?: string` - Parámetro URL para filtrado
- `optional?: boolean` - Puede cargar sin dependencia

**Cascada (Dependencias):**
```typescript
[
  {
    key: 'gradeId',
    type: 'selectAsync',
    optionsUrl: '/api/select/grades',
    location: 'quick'
  },
  {
    key: 'classroomId',
    type: 'selectAsync',
    optionsUrl: '/api/select/classrooms',
    location: 'quick',
    dependsOn: 'gradeId',      // Depende de gradeId
    filterParam: 'grade_id'    // URL será: /api/select/classrooms?grade_id=5
  }
]
```

---

### 8. SelectMultiple (Select múltiple)

```typescript
{
  key: 'subjects',
  type: 'selectMultiple',
  label: 'Materias',
  placeholder: 'Selecciona materias',
  location: 'quick',
  clearable: true,
  maxSelections: 5,
  options: [
    { label: 'Matemáticas', value: 'math' },
    { label: 'Ciencias', value: 'science' }
  ]
}
```

**Propiedades:**
- `options: SelectOption[]` - Opciones estáticas
- `maxSelections?: number` - Máximo de selecciones permitidas

**Valor retornado:** `string[]` - Array de valores seleccionados

---

### 9. SelectAsyncMultiple (Select múltiple asíncrono)

```typescript
{
  key: 'studentIds',
  type: 'selectAsyncMultiple',
  label: 'Estudiantes',
  placeholder: 'Selecciona estudiantes',
  location: 'advanced',
  optionsUrl: '/api/select/students',
  clearable: true,
  maxSelections: 10,
  dependsOn: 'classroomId'
}
```

**Propiedades:**
- Combina propiedades de `SelectAsync` y `SelectMultiple`
- Soporta dependencias y filtrado en cascada

---

### 10. SelectMeilisearch (Búsqueda instantánea)

```typescript
{
  key: 'studentId',
  type: 'selectMeilisearch',
  label: 'Buscar Estudiante',
  placeholder: 'Escribe para buscar...',
  location: 'quick',
  indexName: 'student',
  labelField: 'full_name',
  valueField: 'id',
  useSchoolFilter: true,
  clearable: true,
  searchPlaceholder: 'Buscar estudiante...'
}
```

**Propiedades:**
- `indexName: string` - Nombre del índice en Meilisearch
- `labelField: string` - Campo a mostrar como label
- `valueField: string` - Campo a usar como value
- `useSchoolFilter?: boolean` - Aplicar filtro de escuela

---

### 11. Toggle (Toggle Group)

```typescript
{
  key: 'view',
  type: 'toggle',
  label: 'Vista',
  location: 'quick',
  options: [
    { label: 'Lista', value: 'list' },
    { label: 'Tarjetas', value: 'cards' },
    { label: 'Tabla', value: 'table' }
  ],
  multiple: false // true para selección múltiple
}
```

**Propiedades:**
- `options: SelectOption[]` - Opciones del toggle
- `multiple?: boolean` - Permitir selección múltiple

**Valor retornado:**
- `multiple: false`: `string` - Un solo valor
- `multiple: true`: `string[]` - Array de valores

---

### 12. Tags (Tags Input)

```typescript
{
  key: 'tags',
  type: 'tags',
  label: 'Etiquetas',
  placeholder: 'Agrega etiquetas',
  location: 'advanced',
  maxTags: 10,
  options: [
    { label: 'Importante', value: 'important' },
    { label: 'Urgente', value: 'urgent' }
  ]
}
```

**Propiedades:**
- `options: SelectOption[]` - Tags predefinidos
- `maxTags?: number` - Máximo de tags permitidos

**Valor retornado:** `string[]` - Array de valores

---

### 13. Checkbox (Casilla de verificación)

```typescript
{
  key: 'isActive',
  type: 'checkbox',
  label: 'Solo estudiantes activos',
  description: 'Mostrar únicamente estudiantes con estado activo',
  location: 'advanced'
}
```

**Propiedades:**
- `description?: string` - Texto descriptivo adicional

**Valor retornado:** `boolean`

---

### 14. Radio (Radio Buttons)

```typescript
{
  key: 'sortOrder',
  type: 'radio',
  label: 'Orden',
  description: 'Selecciona el orden de los resultados',
  location: 'advanced',
  options: [
    { label: 'Ascendente', value: 'asc' },
    { label: 'Descendente', value: 'desc' }
  ]
}
```

**Propiedades:**
- `options: SelectOption[]` - Opciones del radio
- `description?: string` - Texto descriptivo

**Valor retornado:** `string` - Un solo valor

---

### 15. Custom (Campo personalizado)

```typescript
import CustomComponent from './CustomComponent.vue'

{
  key: 'custom',
  type: 'custom',
  label: 'Campo Personalizado',
  location: 'advanced',
  component: markRaw(CustomComponent),
  props: {
    customProp: 'valor'
  }
}
```

**Propiedades:**
- `component: Component` - Componente Vue a renderizar
- `props?: Record<string, any>` - Props a pasar al componente

**El componente debe:**
```vue
<script setup lang="ts">
defineProps<{
  modelValue: any
  field: FilterFieldConfig
}>()

const emit = defineEmits<{
  'update:modelValue': [value: any]
}>()
</script>
```

---

## 🎨 Propiedades Comunes

Todas las configuraciones de campos comparten estas propiedades base:

```typescript
interface BaseFilterFieldConfig {
  // Obligatorias
  key: string                    // Clave única del campo
  type: FilterFieldType          // Tipo de campo
  label: string                  // Label visible
  location: 'quick' | 'advanced' // Ubicación del filtro

  // Opcionales - Comportamiento
  placeholder?: string           // Placeholder del campo
  required?: boolean             // Si el campo es requerido
  disabled?: boolean             // Si el campo está deshabilitado
  visible?: boolean              // Visibilidad estática

  // Opcionales - Visibilidad Condicional
  visibleWhen?: VisibilityCondition | MultipleVisibilityConditions

  // Opcionales - Funciones
  transform?: (value: any) => any              // Transformar valor
  validate?: (value: any) => boolean | string  // Validación personalizada

  // Opcionales - Estilo
  class?: string                 // Clases CSS adicionales
}
```

---

## 🔀 Visibilidad Condicional

Muestra u oculta filtros dinámicamente basándose en otros filtros.

### Condición Simple

```typescript
{
  key: 'advancedField',
  type: 'text',
  label: 'Campo Avanzado',
  location: 'quick',
  visibleWhen: {
    field: 'showAdvanced',  // Campo a observar
    operator: 'truthy'      // Condición
  }
}
```

### Operadores Disponibles

| Operador | Descripción | Requiere `value` | Ejemplo |
|----------|-------------|------------------|---------|
| `equals` | Igual a | ✅ | `{ field: 'type', operator: 'equals', value: 'user' }` |
| `notEquals` | Diferente de | ✅ | `{ field: 'status', operator: 'notEquals', value: 'deleted' }` |
| `in` | Está en array | ✅ | `{ field: 'type', operator: 'in', value: ['user', 'admin'] }` |
| `notIn` | No está en array | ✅ | `{ field: 'role', operator: 'notIn', value: ['guest'] }` |
| `truthy` | Es verdadero | ❌ | `{ field: 'enabled', operator: 'truthy' }` |
| `falsy` | Es falso | ❌ | `{ field: 'disabled', operator: 'falsy' }` |
| `isEmpty` | Está vacío | ❌ | `{ field: 'search', operator: 'isEmpty' }` |
| `isNotEmpty` | No está vacío | ❌ | `{ field: 'filter', operator: 'isNotEmpty' }` |
| `greaterThan` | Mayor que | ✅ | `{ field: 'age', operator: 'greaterThan', value: 18 }` |
| `lessThan` | Menor que | ✅ | `{ field: 'price', operator: 'lessThan', value: 100 }` |
| `contains` | Array contiene | ✅ | `{ field: 'tags', operator: 'contains', value: 'urgent' }` |
| `custom` | Función personalizada | ✅ (customFn) | Ver abajo |

### Múltiples Condiciones

```typescript
{
  key: 'conditionalField',
  type: 'select',
  label: 'Campo Condicional',
  location: 'advanced',
  options: [...],
  visibleWhen: {
    logic: 'AND', // o 'OR'
    conditions: [
      { field: 'showAdvanced', operator: 'truthy' },
      { field: 'type', operator: 'equals', value: 'complex' }
    ]
  }
}
```

### Función Personalizada

```typescript
{
  key: 'customConditional',
  type: 'text',
  label: 'Campo con Lógica Personalizada',
  location: 'advanced',
  visibleWhen: {
    field: 'anyField',
    operator: 'custom',
    customFn: (fieldValue, allFilters) => {
      // Lógica personalizada
      return allFilters.age > 18 && allFilters.status === 'active'
    }
  }
}
```

---

## 🎯 Location (Ubicación)

Define dónde se muestra el filtro:

| Location | Descripción | Uso Recomendado |
|----------|-------------|-----------------|
| `quick` | Siempre visible afuera | Filtros de uso frecuente |
| `advanced` | Dentro del dropdown "Más Filtros" | Filtros opcionales/avanzados |

```typescript
{
  fields: [
    // Filtros rápidos (siempre visibles)
    { key: 'search', type: 'text', location: 'quick' },
    { key: 'status', type: 'select', location: 'quick' },

    // Filtros avanzados (en dropdown)
    { key: 'createdBy', type: 'selectAsync', location: 'advanced' },
    { key: 'tags', type: 'tags', location: 'advanced' }
  ]
}
```

---

## 🔗 Rutas API Centralizadas

Usa las rutas centralizadas desde el composable:

```typescript
import { SELECT_API_ROUTES, MEILISEARCH_INDEXES } from '@/modules/shared/composables/selects'

const config: DynamicFiltersConfig = {
  fields: [
    {
      key: 'gradeId',
      type: 'selectAsync',
      optionsUrl: SELECT_API_ROUTES.GRADES,  // '/api/select/grades'
      // ...
    },
    {
      key: 'studentId',
      type: 'selectMeilisearch',
      indexName: MEILISEARCH_INDEXES.STUDENT,  // 'student'
      // ...
    }
  ]
}
```

### Rutas Disponibles

| Constante | Valor | Descripción |
|-----------|-------|-------------|
| `SELECT_API_ROUTES.TRANSPORT_TYPES` | `/api/select/transport-types` | Tipos de transporte |
| `SELECT_API_ROUTES.BUS_SCHEDULES` | `/api/select/bus-schedules` | Horarios de bus |
| `SELECT_API_ROUTES.GRADES` | `/api/select/grades` | Grados |
| `SELECT_API_ROUTES.GRADE_GROUPS` | `/api/select/group-grades` | Grupos de grados |
| `SELECT_API_ROUTES.SCHOOL_GATES` | `/api/select/school-gates` | Puertas de la escuela |
| `SELECT_API_ROUTES.STUDENTS` | `/api/select/students` | Estudiantes |
| `SELECT_API_ROUTES.ROUTES` | `/api/select/routes` | Rutas |

### Índices Meilisearch

| Constante | Valor |
|-----------|-------|
| `MEILISEARCH_INDEXES.STUDENT` | `student` |

---

## 📊 Ejemplos por Caso de Uso

### Búsqueda Simple (Modo Auto)

```typescript
{
  applyMode: 'auto',
  debounceTime: 500,
  showClearButton: true,
  fields: [
    {
      key: 'search',
      type: 'text',
      label: 'Buscar',
      placeholder: 'Escribe para buscar...',
      location: 'quick',
      clearable: true
    }
  ]
}
```

### Formulario Complejo (Modo Manual)

```typescript
{
  applyMode: 'manual',
  showApplyButton: true,
  showClearButton: true,
  applyOnClear: false,
  applyButtonText: 'Buscar Estudiantes',
  clearButtonText: 'Resetear',
  fields: [
    {
      key: 'name',
      type: 'text',
      label: 'Nombre',
      location: 'quick'
    },
    {
      key: 'gradeId',
      type: 'selectAsync',
      label: 'Grado',
      optionsUrl: '/api/select/grades',
      location: 'quick'
    },
    {
      key: 'isActive',
      type: 'checkbox',
      label: 'Solo activos',
      location: 'advanced'
    }
  ]
}
```

### Filtros en Cascada (3 niveles)

```typescript
{
  applyMode: 'auto',
  debounceTime: 300,
  fields: [
    // Nivel 1: Grado
    {
      key: 'gradeId',
      type: 'selectAsync',
      label: 'Grado',
      optionsUrl: '/api/select/grades',
      location: 'quick'
    },
    // Nivel 2: Aula (depende de Grado)
    {
      key: 'classroomId',
      type: 'selectAsync',
      label: 'Aula',
      optionsUrl: '/api/select/classrooms',
      location: 'quick',
      dependsOn: 'gradeId',
      filterParam: 'grade_id'
    },
    // Nivel 3: Estudiante (depende de Aula)
    {
      key: 'studentId',
      type: 'selectAsync',
      label: 'Estudiante',
      optionsUrl: '/api/select/students',
      location: 'quick',
      dependsOn: 'classroomId',
      filterParam: 'classroom_id'
    }
  ]
}
```

### Filtros con Visibilidad Condicional

```typescript
{
  applyMode: 'auto',
  debounceTime: 300,
  fields: [
    // Checkbox para activar filtros adicionales
    {
      key: 'showAdvanced',
      type: 'checkbox',
      label: 'Mostrar filtros avanzados',
      location: 'quick'
    },
    // Select de tipo de permiso
    {
      key: 'permission_type',
      type: 'select',
      label: 'Tipo de Permiso',
      location: 'quick',
      options: [
        { label: 'Transporte', value: 'transport' },
        { label: 'Ausencia', value: 'absence' }
      ]
    },
    // Campo visible solo si checkbox está marcado
    {
      key: 'priority',
      type: 'select',
      label: 'Prioridad',
      location: 'quick',
      options: [
        { label: 'Alta', value: 'high' },
        { label: 'Baja', value: 'low' }
      ],
      visibleWhen: {
        field: 'showAdvanced',
        operator: 'truthy'
      }
    },
    // Campo visible solo si tipo es 'transport'
    {
      key: 'route_id',
      type: 'selectAsync',
      label: 'Ruta',
      optionsUrl: '/api/select/routes',
      location: 'quick',
      visibleWhen: {
        field: 'permission_type',
        operator: 'equals',
        value: 'transport'
      }
    }
  ]
}
```

---

## 🎪 Eventos

```typescript
// Emitido cuando cambian los filtros (modo auto/manual)
@update:filters="(filters: FiltersObject) => void"

// Emitido cuando se aplica (modo auto: después de debounce, modo manual: clic en Aplicar)
@apply="() => void"

// Emitido cuando se limpian los filtros
@clear="() => void"
```

---

## 🛠️ Utilidades

### Funciones Helper

```typescript
import {
  getQuickFilters,
  getAdvancedFilters,
  countActiveFilters,
  hasActiveFilters,
  clearAllFilters,
  isFieldVisible,
  formatDateValue
} from '@/modules/nadota/filters/utils/filterHelpers'

// Obtener filtros por ubicación
const quickFields = getQuickFilters(config.fields)
const advancedFields = getAdvancedFilters(config.fields)

// Contar filtros activos
const count = countActiveFilters(filters, config.fields)

// Verificar si hay filtros activos
const hasFilters = hasActiveFilters(filters, config.fields)

// Limpiar todos los filtros
const clearedFilters = clearAllFilters(filters, config.fields)

// Verificar visibilidad de un campo
const isVisible = isFieldVisible(field, filters)

// Formatear fecha
const isoDate = formatDateValue(dateValue, 'iso') // "2025-11-18"
```

---

## 🚀 Tips y Mejores Prácticas

### 1. Usa Rutas Centralizadas
✅ **Correcto:**
```typescript
import { SELECT_API_ROUTES } from '@/modules/shared/composables/selects'

optionsUrl: SELECT_API_ROUTES.GRADES
```

❌ **Incorrecto:**
```typescript
optionsUrl: '/api/select/grades'  // Hardcoded
```

### 2. Define Tipos para tus Filtros
```typescript
interface StudentFilters {
  search?: string
  gradeId?: number
  isActive?: boolean
  dateFrom?: string
  dateTo?: string
}

const filters = ref<StudentFilters>({})
```

### 3. Usa Debounce en Modo Auto
```typescript
{
  applyMode: 'auto',
  debounceTime: 500,  // Evita llamadas excesivas
}
```

### 4. Separa Filtros por Frecuencia de Uso
- **Quick**: Filtros que se usan en el 80% de las búsquedas
- **Advanced**: Filtros opcionales o casos especiales

### 5. Aprovecha Visibilidad Condicional
Muestra solo los filtros relevantes según el contexto:
```typescript
{
  key: 'busSchedule',
  type: 'selectAsync',
  optionsUrl: '/api/select/bus-schedules',
  location: 'quick',
  visibleWhen: {
    field: 'permission_type',
    operator: 'in',
    value: ['transport_change', 'fixed_change']
  }
}
```

### 6. Usa outputFormat para Fechas
```typescript
{
  key: 'dateRange',
  type: 'dateRange',
  keyFrom: 'dateFrom',
  keyTo: 'dateTo',
  outputFormat: 'iso',  // Retorna "2025-11-18" en lugar de objeto
  location: 'quick'
}
```

---

## 📦 Estructura de Archivos

```
dynamic-filters/
├── index.ts                      # Exportaciones principales
├── index.md                      # Esta documentación
├── README.md                     # Documentación completa
├── ARCHITECTURE.md               # Análisis de arquitectura
├── DynamicFilters.vue           # Componente principal
├── DynamicFiltersDemo.vue       # Ejemplos en playground
├── types/
│   └── index.ts                 # Tipos TypeScript
├── components/
│   ├── QuickFilters.vue         # Filtros rápidos
│   ├── AdvancedFiltersDropdown.vue
│   ├── FilterActions.vue        # Botones Aplicar/Limpiar
│   ├── FilterField.vue          # Renderer universal
│   └── DateRangeField.vue       # Campo de rango de fechas
└── utils/
    └── filterHelpers.ts         # Funciones utilitarias
```

---

## 📚 Recursos Adicionales

- **Ejemplos en vivo**: Ve a `/playground` y selecciona "Dynamic Filters"
- **Demo completa**: `DynamicFiltersDemo.vue` tiene 8 ejemplos interactivos
- **Documentación completa**: [README.md](./README.md)
- **Análisis técnico**: [ARCHITECTURE.md](./ARCHITECTURE.md)

---

**Última actualización:** 2025-11-18 (v1.1.0)
**Desarrollado con ❤️ para SchoolAid**
