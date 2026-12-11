# DynamicFilters - Documentación Completa

Sistema de filtros dinámicos y configurables para Vue 3 + TypeScript.

## 📋 Tabla de Contenido

- [Introducción](#introducción)
- [Instalación](#instalación)
- [Uso Básico](#uso-básico)
- [Tipos de Filtros Disponibles](#tipos-de-filtros-disponibles)
- [Configuración de Selects Asíncronos](#configuración-de-selects-asíncronos)
- [Características Avanzadas](#características-avanzadas)
- [Ejemplos Completos](#ejemplos-completos)

---

## Introducción

`DynamicFilters` es un sistema de filtros flexible y reutilizable que permite crear interfaces de filtrado complejas de forma declarativa mediante configuración JSON.

### Características Principales

- ✅ **17+ tipos de filtros** predefinidos
- ✅ **Modo automático y manual** de aplicación de filtros
- ✅ **Debounce configurable** para optimizar peticiones
- ✅ **Selects asíncronos** con rutas API centralizadas
- ✅ **Búsqueda instantánea** con Meilisearch
- ✅ **Filtros en cascada** (dependencias entre selects)
- ✅ **Visibilidad condicional** (mostrar/ocultar filtros dinámicamente)
- ✅ **Formato de fechas configurable** (object, ISO, datetime-local)
- ✅ **Filtros rápidos y avanzados** (quick/advanced)
- ✅ **TypeScript completo** con inferencia de tipos

---

## Instalación

```typescript
import { DynamicFilters } from '@/modules/nadota/filters'
import type { DynamicFiltersConfig, FiltersObject } from '@/modules/nadota/filters'
```

---

## Uso Básico

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { DynamicFilters } from '@/modules/nadota/filters'
import type { DynamicFiltersConfig, FiltersObject } from '@/modules/nadota/filters'

const filters = ref<FiltersObject>({
  search: '',
  status: undefined,
  dateFrom: undefined
})

const config: DynamicFiltersConfig = {
  applyMode: 'auto',
  debounceTime: 500,

  fields: [
    {
      key: 'search',
      type: 'text',
      label: 'Buscar',
      placeholder: 'Buscar estudiantes...',
      location: 'quick',
      clearable: true
    },
    {
      key: 'status',
      type: 'select',
      label: 'Estado',
      location: 'quick',
      options: [
        { label: 'Activo', value: 1 },
        { label: 'Inactivo', value: 0 }
      ]
    }
  ]
}

const handleApply = (appliedFilters: FiltersObject) => {
  console.log('Filtros aplicados:', appliedFilters)
  // Aquí haces la petición al API con los filtros
}
</script>

<template>
  <DynamicFilters
    :config="config"
    v-model:filters="filters"
    @apply="handleApply"
  />
</template>
```

---

## Tipos de Filtros Disponibles

### 1. Text (Texto)

Input de texto simple.

```typescript
{
  key: 'search',
  type: 'text',
  label: 'Buscar',
  placeholder: 'Buscar...',
  location: 'quick',
  clearable: true,
  maxLength: 100,
  minLength: 3
}
```

### 2. Number (Número)

Input numérico con validaciones.

```typescript
{
  key: 'age',
  type: 'number',
  label: 'Edad',
  placeholder: 'Edad mínima',
  location: 'quick',
  min: 0,
  max: 100,
  step: 1,
  clearable: true
}
```

### 3. Date (Fecha única)

Selector de fecha con calendario.

```typescript
{
  key: 'birthDate',
  type: 'date',
  label: 'Fecha de Nacimiento',
  location: 'advanced',
  clearable: true,
  outputFormat: 'iso', // 'object' | 'iso' | 'YYYY-MM-DD' | 'datetime-local'
  minDate: parseDate('2000-01-01'),
  maxDate: parseDate('2025-12-31')
}
```

**Formatos de salida:**
- `'object'` (default): Retorna objeto DateValue
- `'iso'` o `'YYYY-MM-DD'`: Retorna string "2025-11-01"
- `'datetime-local'`: Retorna string "2025-11-01T00:00"

### 4. DateRange (Rango de fechas)

Selector de rango con dos calendarios.

```typescript
{
  key: 'dateRange',
  type: 'dateRange',
  label: 'Rango de Fechas',
  keyFrom: 'dateFrom',
  keyTo: 'dateTo',
  labelFrom: 'Desde',
  labelTo: 'Hasta',
  location: 'quick',
  clearable: true,
  outputFormat: 'iso'
}
```

**Valores emitidos:**
```typescript
{
  dateFrom: "2025-11-01",
  dateTo: "2025-11-30"
}
```

### 5. DateTime (Fecha y hora)

Input nativo de fecha y hora.

```typescript
{
  key: 'appointmentTime',
  type: 'datetime',
  label: 'Fecha y Hora',
  location: 'advanced',
  clearable: true,
  outputFormat: 'datetime-local'
}
```

### 6. Select (Select simple)

Dropdown con opciones estáticas.

```typescript
{
  key: 'status',
  type: 'select',
  label: 'Estado',
  placeholder: 'Seleccionar estado',
  location: 'quick',
  clearable: true,
  options: [
    { label: 'Activo', value: 1 },
    { label: 'Inactivo', value: 0, disabled: true },
    { label: 'Pendiente', value: 2, icon: Clock }
  ]
}
```

### 7. SelectAsync (Select con carga asíncrona)

Dropdown con opciones cargadas desde API.

```typescript
{
  key: 'gradeId',
  type: 'selectAsync',
  label: 'Grado',
  placeholder: 'Seleccionar grado',
  location: 'quick',
  optionsUrl: '/api/select/grades',
  searchPlaceholder: 'Buscar grado...',
  clearable: true
}
```

**Con rutas centralizadas:**

```typescript
import { SELECT_API_ROUTES } from '@/modules/shared/composables/selects'

{
  key: 'gradeId',
  type: 'selectAsync',
  optionsUrl: SELECT_API_ROUTES.GRADES,
  // ...
}
```

### 8. SelectMultiple (Select múltiple estático)

Selección múltiple con opciones estáticas.

```typescript
{
  key: 'subjects',
  type: 'selectMultiple',
  label: 'Materias',
  placeholder: 'Seleccionar materias...',
  location: 'quick',
  clearable: true,
  maxSelections: 3, // Límite opcional
  options: [
    { label: 'Matemáticas', value: 'math' },
    { label: 'Ciencias', value: 'science' },
    { label: 'Historia', value: 'history' }
  ]
}
```

**Valor retornado:**
```typescript
subjects: ["math", "science", "history"]
```

### 9. SelectAsyncMultiple (Select múltiple asíncrono)

Selección múltiple con carga asíncrona.

```typescript
{
  key: 'gradeIds',
  type: 'selectAsyncMultiple',
  label: 'Grados',
  placeholder: 'Seleccionar grados...',
  location: 'advanced',
  optionsUrl: '/api/select/grades',
  searchPlaceholder: 'Buscar grado...',
  clearable: true,
  maxSelections: 5
}
```

### 10. SelectMeilisearch (Búsqueda instantánea)

Select con búsqueda en Meilisearch para grandes datasets.

```typescript
{
  key: 'studentId',
  type: 'selectMeilisearch',
  label: 'Estudiante',
  placeholder: 'Seleccionar estudiante',
  location: 'advanced',
  indexName: 'student',
  labelField: 'full_name',
  valueField: 'id',
  searchPlaceholder: 'Buscar por nombre...',
  useSchoolFilter: true,
  clearable: true
}
```

**Con configuración centralizada:**

```typescript
import { MEILISEARCH_INDEXES } from '@/modules/shared/composables/selects'

{
  key: 'studentId',
  type: 'selectMeilisearch',
  indexName: MEILISEARCH_INDEXES.STUDENT,
  labelField: 'full_name',
  valueField: 'id',
  // ...
}
```

### 11. Toggle (Toggle Group)

Grupo de botones de alternancia.

```typescript
{
  key: 'routeType',
  type: 'toggle',
  label: 'Tipo de Ruta',
  location: 'quick',
  multiple: false, // true para selección múltiple
  options: [
    { label: 'AM', value: 'am', icon: ArrowUp },
    { label: 'PM', value: 'pm', icon: ArrowDown }
  ]
}
```

### 12. Tags (Tags Input)

Input de etiquetas con dropdown.

```typescript
{
  key: 'statusTags',
  type: 'tags',
  label: 'Estado',
  location: 'quick',
  maxTags: 5,
  options: [
    {
      label: 'Pendiente',
      value: 0,
      icon: Clock,
      color: 'bg-yellow-100 text-yellow-800 border-yellow-200'
    },
    {
      label: 'Aprobado',
      value: 1,
      icon: CheckCircle2,
      color: 'bg-green-100 text-green-800 border-green-200'
    }
  ]
}
```

### 13. Checkbox (Casilla de verificación)

Checkbox simple.

```typescript
{
  key: 'isActive',
  type: 'checkbox',
  label: 'Solo estudiantes activos',
  description: 'Filtrar solo registros activos',
  location: 'advanced'
}
```

### 14. Radio (Radio Buttons)

Grupo de radio buttons.

```typescript
{
  key: 'gender',
  type: 'radio',
  label: 'Género',
  description: 'Selecciona el género',
  location: 'advanced',
  options: [
    { label: 'Masculino', value: 'M' },
    { label: 'Femenino', value: 'F' },
    { label: 'Otro', value: 'O' }
  ]
}
```

### 15. Custom (Campo personalizado)

Renderiza un componente Vue personalizado.

```typescript
{
  key: 'customField',
  type: 'custom',
  label: 'Campo Personalizado',
  location: 'advanced',
  component: MyCustomComponent,
  props: {
    customProp1: 'value1',
    customProp2: 42
  }
}
```

---

## Configuración de Selects Asíncronos

### Rutas API Centralizadas

Todas las rutas de los selects están centralizadas en composables para mantener consistencia.

**Archivo:** `src/modules/shared/composables/selects/usePermissionSelects.ts`

```typescript
export const SELECT_API_ROUTES = {
  TRANSPORT_TYPES: '/api/select/transport-types',
  BUS_SCHEDULES: '/api/select/bus-schedules',
  GRADES: '/api/select/grades',
  GRADE_GROUPS: '/api/select/group-grades',
  SCHOOL_GATES: '/api/select/school-gates',
  STUDENTS: '/api/select/students',
} as const

export const MEILISEARCH_INDEXES = {
  STUDENT: 'student',
} as const
```

### Uso de Composables

#### Opción 1: Importar rutas directamente

```typescript
import { SELECT_API_ROUTES } from '@/modules/shared/composables/selects'

const config: DynamicFiltersConfig = {
  fields: [
    {
      key: 'gradeId',
      type: 'selectAsync',
      optionsUrl: SELECT_API_ROUTES.GRADES,
      // ...
    }
  ]
}
```

#### Opción 2: Usar hooks individuales

```typescript
import { useGradesSelect } from '@/modules/shared/composables/selects'

const { optionsUrl } = useGradesSelect()

const config: DynamicFiltersConfig = {
  fields: [
    {
      key: 'gradeId',
      type: 'selectAsync',
      optionsUrl: optionsUrl.value,
      // ...
    }
  ]
}
```

#### Opción 3: Usar el hook principal

```typescript
import { usePermissionSelects } from '@/modules/shared/composables/selects'

const selects = usePermissionSelects()

const config: DynamicFiltersConfig = {
  fields: [
    {
      key: 'gradeId',
      type: 'selectAsync',
      optionsUrl: selects.routes.GRADES,
      // ...
    }
  ]
}
```

### Selects con Filtros Dinámicos

Algunos composables aceptan parámetros para filtrar resultados:

```typescript
import { useBusSchedulesSelect } from '@/modules/shared/composables/selects'

const routeTypeId = ref(1)
const { optionsUrl } = useBusSchedulesSelect(routeTypeId)

// URL generada: /api/select/bus-schedules?route_type_id=1
```

```typescript
import { useStudentsSelect } from '@/modules/shared/composables/selects'

const gradeId = ref(5)
const { optionsUrl } = useStudentsSelect(gradeId)

// URL generada: /api/select/students?grade_id=5
```

### Composables Disponibles

| Composable | Ruta API | Parámetros |
|------------|----------|------------|
| `useTransportTypesSelect()` | `/api/select/transport-types` | - |
| `useBusSchedulesSelect(routeTypeId?)` | `/api/select/bus-schedules` | `route_type_id` |
| `useGradesSelect()` | `/api/select/grades` | - |
| `useGradeGroupsSelect()` | `/api/select/group-grades` | - |
| `useSchoolGatesSelect()` | `/api/select/school-gates` | - |
| `useStudentsSelect(gradeId?)` | `/api/select/students` | `grade_id` |
| `useStudentMeilisearchSelect()` | Meilisearch: `student` | - |
| `useSelectSchoolGates()` | `/api/select/school-gates` | - |
| `useSelectStops()` | - | - |
| `useSelectRoutes()` | - | - |
| `useSelectWeekdays()` | - | - |
| `useSelectCalendarTags()` | - | - |
| `useSelectEcas()` | - | - |
| `useSelectEcaSchedules()` | - | - |

---

## Características Avanzadas

### 1. Filtros en Cascada (Dependencias)

Los selects pueden depender de otros filtros, cargando sus opciones dinámicamente.

```typescript
{
  fields: [
    // Filtro principal
    {
      key: 'gradeId',
      type: 'selectAsync',
      label: 'Grado',
      location: 'quick',
      optionsUrl: '/api/select/grades'
    },

    // Filtro dependiente
    {
      key: 'classroomId',
      type: 'selectAsync',
      label: 'Aula',
      location: 'quick',
      optionsUrl: '/api/select/classrooms',
      dependsOn: 'gradeId',           // Depende del campo 'gradeId'
      filterParam: 'grade_id',        // Parámetro enviado en la URL
      optional: false                 // Requiere valor en gradeId para cargar
    },

    // Segundo nivel de dependencia
    {
      key: 'studentId',
      type: 'selectAsync',
      label: 'Estudiante',
      location: 'quick',
      optionsUrl: '/api/select/students',
      dependsOn: 'classroomId',
      filterParam: 'classroom_id'
    }
  ]
}
```

**Comportamiento:**
- `classroomId` se deshabilita hasta que se seleccione un `gradeId`
- Al seleccionar `gradeId = 5`, se carga: `/api/select/classrooms?grade_id=5`
- Si cambias el `gradeId`, el `classroomId` se limpia automáticamente
- `studentId` depende de `classroomId`, formando una cascada de 3 niveles

### 2. Modo de Aplicación de Filtros

#### Modo Automático (Auto)

Los filtros se aplican automáticamente al cambiar.

```typescript
{
  applyMode: 'auto',
  debounceTime: 500,        // Espera 500ms después del último cambio
  showApplyButton: false,   // Opcional: mostrar botón de aplicar
  showClearButton: true     // Mostrar botón de limpiar
}
```

#### Modo Manual

Los filtros se aplican solo al hacer clic en "Aplicar".

```typescript
{
  applyMode: 'manual',
  showApplyButton: true,
  showClearButton: true,
  applyOnClear: false,      // No aplicar automáticamente al limpiar
  applyButtonText: 'Buscar Estudiantes',
  clearButtonText: 'Resetear Filtros'
}
```

### 3. Formato de Fechas Configurable

```typescript
{
  key: 'dateRange',
  type: 'dateRange',
  keyFrom: 'dateFrom',
  keyTo: 'dateTo',
  outputFormat: 'iso'  // Retorna "2025-11-01" en lugar de DateValue
}
```

**Valores retornados según formato:**

| outputFormat | Valor retornado |
|--------------|----------------|
| `'object'` (default) | `CalendarDate { year: 2025, month: 11, day: 1 }` |
| `'iso'` o `'YYYY-MM-DD'` | `"2025-11-01"` |
| `'datetime-local'` | `"2025-11-01T00:00"` |

### 4. Filtros Rápidos vs Avanzados

```typescript
{
  fields: [
    // Filtros rápidos (siempre visibles)
    {
      key: 'search',
      type: 'text',
      location: 'quick',
      // ...
    },

    // Filtros avanzados (dentro de dropdown)
    {
      key: 'advancedFilter',
      type: 'select',
      location: 'advanced',
      // ...
    }
  ],

  advancedFiltersTitle: 'Filtros Avanzados',
  showActiveFiltersCount: true  // Muestra "3 filtros activos"
}
```

### 5. Validación y Transformación

```typescript
{
  key: 'email',
  type: 'text',
  label: 'Email',
  location: 'quick',

  // Validación personalizada
  validate: (value) => {
    if (!value) return true
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(value) || 'Email inválido'
  },

  // Transformación antes de emitir
  transform: (value) => {
    return value?.toLowerCase().trim()
  }
}
```

### 6. Contador de Filtros Activos

```typescript
{
  showActiveFiltersCount: true,  // Muestra badge con número de filtros activos
}
```

### 7. Clases CSS Personalizadas

```typescript
{
  containerClass: 'custom-container',
  quickFiltersClass: 'custom-quick-filters',

  fields: [
    {
      key: 'field1',
      class: 'w-64 custom-field',  // Clases específicas del campo
      // ...
    }
  ]
}
```

### 8. Visibilidad Condicional

Muestra u oculta filtros dinámicamente basándose en el valor de otros filtros.

#### Condición Simple

```typescript
{
  fields: [
    // Checkbox para activar/desactivar filtros adicionales
    {
      key: 'showAdvanced',
      type: 'checkbox',
      label: 'Mostrar filtros avanzados',
      location: 'quick'
    },

    // Este campo solo se muestra si el checkbox está marcado
    {
      key: 'advancedOption',
      type: 'select',
      label: 'Opción Avanzada',
      location: 'quick',
      options: [
        { label: 'Opción 1', value: 'opt1' },
        { label: 'Opción 2', value: 'opt2' }
      ],
      visibleWhen: {
        field: 'showAdvanced',
        operator: 'truthy'
      }
    }
  ]
}
```

#### Condición con Valores Específicos

```typescript
{
  key: 'bus_schedule_id',
  type: 'selectAsync',
  label: 'Horario de Bus',
  location: 'quick',
  optionsUrl: '/api/select/bus-schedules',
  // Solo visible si el tipo de permiso es 'transport_change' o 'fixed_change'
  visibleWhen: {
    field: 'permission_type',
    operator: 'in',
    value: ['transport_change', 'fixed_change']
  }
}
```

#### Múltiples Condiciones (AND/OR)

```typescript
{
  key: 'priority',
  type: 'select',
  label: 'Prioridad',
  location: 'advanced',
  options: [
    { label: 'Alta', value: 'high' },
    { label: 'Media', value: 'medium' },
    { label: 'Baja', value: 'low' }
  ],
  // Visible solo si AMBAS condiciones son verdaderas
  visibleWhen: {
    logic: 'AND',
    conditions: [
      { field: 'showAdvanced', operator: 'truthy' },
      { field: 'permission_type', operator: 'isNotEmpty' }
    ]
  }
}
```

#### Operadores Disponibles

| Operador | Descripción | Requiere `value` |
|----------|-------------|------------------|
| `equals` | Valor debe ser igual | ✅ |
| `notEquals` | Valor debe ser diferente | ✅ |
| `in` | Valor debe estar en el array | ✅ (array) |
| `notIn` | Valor no debe estar en el array | ✅ (array) |
| `truthy` | Valor debe ser truthy (ideal para checkboxes) | ❌ |
| `falsy` | Valor debe ser falsy | ❌ |
| `isEmpty` | Valor vacío (null, undefined, '', []) | ❌ |
| `isNotEmpty` | Valor no vacío | ❌ |
| `greaterThan` | Mayor que (números) | ✅ |
| `lessThan` | Menor que (números) | ✅ |
| `contains` | Array contiene el valor | ✅ |
| `custom` | Función personalizada | ✅ (customFn) |

#### Función Personalizada

```typescript
{
  key: 'customField',
  type: 'text',
  label: 'Campo Personalizado',
  location: 'advanced',
  visibleWhen: {
    field: 'otherField',
    operator: 'custom',
    customFn: (fieldValue, allFilters) => {
      // Lógica personalizada
      return fieldValue > 10 && allFilters.status === 'active'
    }
  }
}
```

**Comportamiento:**
- Los campos se ocultan/muestran reactivamente según los valores de otros filtros
- Si un campo oculto tiene un valor, el valor se mantiene (no se limpia automáticamente)
- Las condiciones se evalúan en cada cambio de filtros
- Puedes combinar `visibleWhen` con `dependsOn` para crear flujos complejos

---

## Ejemplos Completos

### Ejemplo 1: Filtros de Estudiantes

```typescript
import { ref } from 'vue'
import { SELECT_API_ROUTES, MEILISEARCH_INDEXES } from '@/modules/shared/composables/selects'
import { DynamicFilters } from '@/modules/nadota/filters'
import type { DynamicFiltersConfig, FiltersObject } from '@/modules/nadota/filters'

const filters = ref<FiltersObject>({
  search: '',
  gradeId: undefined,
  isActive: true,
  dateFrom: undefined,
  dateTo: undefined
})

const config: DynamicFiltersConfig = {
  applyMode: 'auto',
  debounceTime: 500,
  showClearButton: true,

  fields: [
    // Quick filters
    {
      key: 'search',
      type: 'text',
      label: 'Buscar',
      placeholder: 'Buscar estudiantes...',
      location: 'quick',
      clearable: true
    },
    {
      key: 'gradeId',
      type: 'selectAsync',
      label: 'Grado',
      placeholder: 'Seleccionar grado',
      location: 'quick',
      optionsUrl: SELECT_API_ROUTES.GRADES,
      clearable: true
    },
    {
      key: 'dateRange',
      type: 'dateRange',
      label: 'Rango de Fechas',
      keyFrom: 'dateFrom',
      keyTo: 'dateTo',
      location: 'quick',
      outputFormat: 'iso',
      clearable: true
    },

    // Advanced filters
    {
      key: 'isActive',
      type: 'checkbox',
      label: 'Solo estudiantes activos',
      location: 'advanced'
    },
    {
      key: 'studentId',
      type: 'selectMeilisearch',
      label: 'Estudiante específico',
      location: 'advanced',
      indexName: MEILISEARCH_INDEXES.STUDENT,
      labelField: 'full_name',
      valueField: 'id',
      useSchoolFilter: true,
      clearable: true
    }
  ]
}

const handleApply = (appliedFilters: FiltersObject) => {
  // Hacer petición al API
  fetchStudents(appliedFilters)
}
```

### Ejemplo 2: Filtros en Cascada (3 niveles)

```typescript
const config: DynamicFiltersConfig = {
  applyMode: 'manual',

  fields: [
    // Nivel 1: Grado
    {
      key: 'gradeId',
      type: 'selectAsync',
      label: 'Grado',
      location: 'quick',
      optionsUrl: '/api/select/grades'
    },

    // Nivel 2: Aula (depende de Grado)
    {
      key: 'classroomId',
      type: 'selectAsync',
      label: 'Aula',
      location: 'quick',
      optionsUrl: '/api/select/classrooms',
      dependsOn: 'gradeId',
      filterParam: 'grade_id',
      optional: false
    },

    // Nivel 3: Estudiante (depende de Aula)
    {
      key: 'studentId',
      type: 'selectAsync',
      label: 'Estudiante',
      location: 'quick',
      optionsUrl: '/api/select/students',
      dependsOn: 'classroomId',
      filterParam: 'classroom_id'
    }
  ]
}
```

### Ejemplo 3: Filtros de Permisos (Estilo Producción)

```typescript
import { Clock, CheckCircle2, XCircle, ArrowUp, ArrowDown } from 'lucide-vue-next'

const config: DynamicFiltersConfig = {
  applyMode: 'auto',
  debounceTime: 300,

  fields: [
    // Quick filters
    {
      key: 'permissionId',
      type: 'number',
      label: 'ID del Permiso',
      placeholder: 'Buscar por ID...',
      location: 'quick',
      clearable: true,
      min: 1
    },
    {
      key: 'statusTags',
      type: 'tags',
      label: 'Estado',
      location: 'quick',
      options: [
        {
          label: 'Pendiente',
          value: 0,
          icon: Clock,
          color: 'bg-yellow-100 text-yellow-800'
        },
        {
          label: 'Aprobado',
          value: 1,
          icon: CheckCircle2,
          color: 'bg-green-100 text-green-800'
        },
        {
          label: 'Rechazado',
          value: 2,
          icon: XCircle,
          color: 'bg-red-100 text-red-800'
        }
      ]
    },
    {
      key: 'dateRange',
      type: 'dateRange',
      keyFrom: 'dateFrom',
      keyTo: 'dateTo',
      location: 'quick',
      outputFormat: 'iso',
      clearable: true
    },
    {
      key: 'routeType',
      type: 'toggle',
      label: 'Tipo de Ruta',
      location: 'quick',
      multiple: false,
      options: [
        { label: 'AM', value: 'am', icon: ArrowUp },
        { label: 'PM', value: 'pm', icon: ArrowDown }
      ]
    },

    // Advanced filters
    {
      key: 'studentId',
      type: 'selectMeilisearch',
      label: 'Estudiante',
      location: 'advanced',
      indexName: 'student',
      labelField: 'full_name',
      valueField: 'id',
      useSchoolFilter: true,
      clearable: true
    },
    {
      key: 'gradeIds',
      type: 'selectAsyncMultiple',
      label: 'Grados',
      location: 'advanced',
      optionsUrl: '/api/select/grades',
      clearable: true
    }
  ]
}
```

---

## API Reference

### Props

| Prop | Tipo | Default | Descripción |
|------|------|---------|-------------|
| `config` | `DynamicFiltersConfig` | - | Configuración de filtros |
| `filters` | `FiltersObject` | `{}` | Valores de filtros (v-model) |

### Events

| Event | Payload | Descripción |
|-------|---------|-------------|
| `update:filters` | `FiltersObject` | Emitido cuando cambia un filtro |
| `apply` | `FiltersObject` | Emitido al aplicar filtros |
| `clear` | - | Emitido al limpiar filtros |

### DynamicFiltersConfig

```typescript
interface DynamicFiltersConfig {
  fields: FilterFieldConfig[]
  applyMode?: 'auto' | 'manual'
  debounceTime?: number
  showApplyButton?: boolean
  showClearButton?: boolean
  applyOnClear?: boolean
  applyButtonText?: string
  clearButtonText?: string
  advancedFiltersTitle?: string
  showActiveFiltersCount?: boolean
  containerClass?: string
  quickFiltersClass?: string
}
```

---

## Utilidades

### Funciones Helper

```typescript
import {
  getQuickFilters,
  getAdvancedFilters,
  countActiveFilters,
  isFilterActive,
  hasActiveFilters,
  clearAllFilters,
  formatDateValue,
  validateField
} from '@/modules/nadota/filters'

// Obtener solo filtros rápidos
const quickFilters = getQuickFilters(config.fields)

// Contar filtros activos
const activeCount = countActiveFilters(filters, config.fields)

// Verificar si hay filtros activos
const hasFilters = hasActiveFilters(filters, config.fields)

// Limpiar todos los filtros
const emptyFilters = clearAllFilters(filters, config.fields)

// Formatear fecha
const formattedDate = formatDateValue(dateValue, 'iso') // "2025-11-01"
```

---

## Mejores Prácticas

### 1. Usa rutas centralizadas

❌ **Evitar:**
```typescript
optionsUrl: '/api/select/grades'
```

✅ **Preferir:**
```typescript
import { SELECT_API_ROUTES } from '@/modules/shared/composables/selects'
optionsUrl: SELECT_API_ROUTES.GRADES
```

### 2. Define tipos para tus filtros

```typescript
interface StudentFilters {
  search: string
  gradeId?: number
  isActive: boolean
  dateFrom?: string
  dateTo?: string
}

const filters = ref<StudentFilters>({
  search: '',
  isActive: true
})
```

### 3. Usa debounce en modo auto

```typescript
{
  applyMode: 'auto',
  debounceTime: 500  // Evita múltiples peticiones mientras escribe
}
```

### 4. Aprovecha las dependencias para UX

```typescript
// En lugar de cargar todas las aulas, solo las del grado seleccionado
{
  key: 'classroomId',
  type: 'selectAsync',
  optionsUrl: '/api/select/classrooms',
  dependsOn: 'gradeId',
  filterParam: 'grade_id'
}
```

### 5. Usa outputFormat para fechas

```typescript
// En lugar de manejar DateValue objects
{
  type: 'dateRange',
  outputFormat: 'iso'  // Retorna strings directamente
}
```

---

## Troubleshooting

### Error: "Cannot read properties of undefined (reading 'isEqual')"

**Causa:** Calendar component recibe string en lugar de DateValue.

**Solución:** Usa `outputFormat: 'iso'` en campos de fecha y el sistema lo maneja automáticamente.

### Los filtros no se aplican automáticamente

**Causa:** `applyMode` está en 'manual'.

**Solución:** Cambia a `applyMode: 'auto'` o asegúrate de tener `showApplyButton: true`.

### Select dependiente no se habilita

**Causa:** El campo `dependsOn` no tiene valor o `optional: false`.

**Solución:** Verifica que el campo principal tenga un valor o usa `optional: true`.

### Debounce no funciona

**Causa:** `debounceTime` está en 0 o `applyMode` es 'manual'.

**Solución:** Usa `applyMode: 'auto'` y `debounceTime > 0`.

---

## Changelog

### v1.1.0 (2025-11-18)
- ✅ **Visibilidad Condicional**: Sistema completo de `visibleWhen` para mostrar/ocultar filtros dinámicamente
- ✅ 12 operadores de condición: `equals`, `notEquals`, `in`, `notIn`, `truthy`, `falsy`, `isEmpty`, `isNotEmpty`, `greaterThan`, `lessThan`, `contains`, `custom`
- ✅ Soporte para múltiples condiciones con lógica `AND`/`OR`
- ✅ Funciones personalizadas con `customFn`
- ✅ Ejemplo interactivo en playground (Ejemplo 8)
- ✅ Documentación completa en README

### v1.0.0 (2025-11-17)
- ✅ Sistema completo de filtros dinámicos
- ✅ 17+ tipos de filtros
- ✅ Selects asíncronos con rutas centralizadas
- ✅ Filtros en cascada
- ✅ Formato de fechas configurable
- ✅ Modo auto/manual
- ✅ Debounce configurable
- ✅ TypeScript completo
- ✅ Documentación completa

---

## Soporte

Para reportar bugs o solicitar features:
- Revisa los ejemplos en `src/modules/playground/views/PlaygroundView.vue`
- Consulta `DynamicFiltersDemo.vue` para ejemplos en vivo
- Revisa el código fuente en `src/modules/shared/components/dynamic-filters/`

---

**Desarrollado con ❤️ para SchoolAid**
