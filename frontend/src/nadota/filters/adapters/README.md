# Adapters para DynamicFilters

Esta carpeta contiene adapters que facilitan la integración de DynamicFilters con otros sistemas de la aplicación, como los composables de selects.

## 📦 Adapters Disponibles

### `useSelectAdapter` / Helpers de Selects

Adapter para integrar los composables de selects (`@/modules/shared/composables/selects`) con DynamicFilters.

## 🚀 Uso

### Opción 1: Usar Helpers (Recomendado)

Los helpers `createSelectAsyncField`, `createSelectAsyncMultipleField` y `createSelectMeilisearchField` facilitan la creación de campos de filtro usando composables de selects.

```ts
import { useGradesSelect, useStudentsSelect, useStudentMeilisearchSelect } from '@/modules/shared/composables/selects'
import { createSelectAsyncField, createSelectMeilisearchField } from '@/modules/nadota/filters'
import type { DynamicFiltersConfig } from '@/modules/nadota/filters'

const gradeId = ref<number>()
const { optionsUrl: gradesUrl } = useGradesSelect()
const { optionsUrl: studentsUrl } = useStudentsSelect(gradeId)
const meilisearchConfig = useStudentMeilisearchSelect()

const filterConfig: DynamicFiltersConfig = {
  applyMode: 'auto',
  debounceTime: 500,
  fields: [
    // Select simple con composable
    createSelectAsyncField({
      key: 'gradeId',
      label: 'Grado',
      location: 'quick',
      optionsUrl: gradesUrl,  // ComputedRef<string> - se mantiene reactivo
      clearable: true
    }),

    // Select con dependencia (cascada)
    createSelectAsyncField({
      key: 'studentId',
      label: 'Estudiante',
      location: 'quick',
      optionsUrl: studentsUrl,  // Se actualiza cuando gradeId cambia
      dependsOn: 'gradeId',
      filterParam: 'grade_id',
      clearable: true
    }),

    // Select Meilisearch
    createSelectMeilisearchField({
      key: 'studentId',
      label: 'Estudiante',
      location: 'advanced',
      meilisearchComposable: meilisearchConfig,
      clearable: true
    })
  ]
}
```

### Opción 2: Usar directamente los composables

También puedes usar los composables directamente y pasar el `optionsUrl`:

```ts
import { useGradesSelect } from '@/modules/shared/composables/selects'
import type { DynamicFiltersConfig } from '@/modules/nadota/filters'

const { optionsUrl } = useGradesSelect()

const filterConfig: DynamicFiltersConfig = {
  fields: [
    {
      key: 'gradeId',
      type: 'selectAsync',
      label: 'Grado',
      location: 'quick',
      // Pasar el ComputedRef directamente (se convertirá a función)
      optionsUrl: () => optionsUrl.value,
      clearable: true
    }
  ]
}
```

## 🔄 Reactividad

Los helpers mantienen la reactividad de los `ComputedRef`:

- Cuando el `optionsUrl` del composable cambia, el filtro se actualiza automáticamente
- Funciona perfectamente con filtros en cascada (dependencias)
- Compatible con todos los composables de selects

## 📚 Composables Disponibles

### Con optionsUrl

- `useSelectGrades()` - Grados
- `useSelectGradeGroups()` - Grupos de grados
- `useSelectSchoolGates()` - Garitas
- `useSelectStops()` - Paradas
- `useSelectBusSchedules(routeTypeId?)` - Horarios de bus (con filtro opcional)
- `useSelectRoutes()` - Rutas
- `useSelectWeekdays()` - Días de la semana
- `useSelectCalendarTags()` - Tags de calendario
- `useSelectEcas()` - ECAs
- `useSelectEcaSchedules()` - Horarios de ECA
- `useSelectGroupRoutes()` - Rutas grupales

### Con permisos (usePermissionSelects)

- `useTransportTypesSelect()` - Tipos de transporte
- `useBusSchedulesSelect(routeTypeId?)` - Horarios de bus
- `useGradesSelect()` - Grados
- `useGradeGroupsSelect()` - Grupos de grados
- `useSchoolGatesSelect()` - Garitas
- `useStudentsSelect(gradeId?)` - Estudiantes (con filtro opcional)

### Meilisearch

- `useStudentMeilisearchSelect()` - Búsqueda de estudiantes con Meilisearch

## 🎯 Ejemplo Completo: Filtros en Cascada

```ts
import { ref } from 'vue'
import { useGradesSelect, useStudentsSelect } from '@/modules/shared/composables/selects'
import { createSelectAsyncField } from '@/modules/nadota/filters'
import type { DynamicFiltersConfig, FiltersObject } from '@/modules/nadota/filters'

const filters = ref<FiltersObject>({
  gradeId: undefined,
  studentId: undefined
})

// Los composables se actualizan reactivamente
const gradeId = computed(() => filters.value.gradeId)
const { optionsUrl: gradesUrl } = useGradesSelect()
const { optionsUrl: studentsUrl } = useStudentsSelect(gradeId)

const filterConfig: DynamicFiltersConfig = {
  applyMode: 'auto',
  debounceTime: 500,
  fields: [
    // Nivel 1: Grado
    createSelectAsyncField({
      key: 'gradeId',
      label: 'Grado',
      location: 'quick',
      optionsUrl: gradesUrl,
      clearable: true
    }),

    // Nivel 2: Estudiante (depende de Grado)
    createSelectAsyncField({
      key: 'studentId',
      label: 'Estudiante',
      location: 'quick',
      optionsUrl: studentsUrl,  // Se actualiza cuando gradeId cambia
      dependsOn: 'gradeId',
      filterParam: 'grade_id',
      optional: false,  // Requiere que gradeId tenga valor
      clearable: true
    })
  ]
}
```

## 💡 Ventajas

1. **Type-safe**: TypeScript completo con autocompletado
2. **Reactivo**: Los cambios en los composables se reflejan automáticamente
3. **Centralizado**: Todas las URLs de selects en un solo lugar
4. **Mantenible**: Cambios en URLs solo requieren actualizar los composables
5. **Consistente**: Mismo patrón en toda la aplicación

## 🔗 Referencias

- [Composables de Selects](../../../shared/composables/selects/README.md)
- [DynamicFilters README](../README.md)
- [DynamicFilters Contracts](../CONTRACTS.md)

