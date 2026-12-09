# Ejemplos de Uso del Adapter de Selects

Ejemplos prácticos de cómo usar los helpers del adapter con los composables de selects.

## Ejemplo 1: Filtros Básicos

```ts
import { useGradesSelect, useSelectSchoolGates } from '@/modules/shared/composables/selects'
import { createSelectAsyncField } from '@/modules/nadota/filters'
import type { DynamicFiltersConfig } from '@/modules/nadota/filters'

const { optionsUrl: gradesUrl } = useGradesSelect()
const { optionsUrl: gatesUrl } = useSelectSchoolGates()

const filterConfig: DynamicFiltersConfig = {
  applyMode: 'auto',
  debounceTime: 500,
  fields: [
    createSelectAsyncField({
      key: 'gradeId',
      label: 'Grado',
      location: 'quick',
      optionsUrl: gradesUrl,
      clearable: true
    }),
    createSelectAsyncField({
      key: 'gateId',
      label: 'Garita',
      location: 'quick',
      optionsUrl: gatesUrl,
      clearable: true
    })
  ]
}
```

## Ejemplo 2: Filtros en Cascada (3 niveles)

```ts
import { ref, computed } from 'vue'
import {
  useGradesSelect,
  useSelectBusSchedules,
  useStudentsSelect
} from '@/modules/shared/composables/selects'
import { createSelectAsyncField } from '@/modules/nadota/filters'
import type { DynamicFiltersConfig, FiltersObject } from '@/modules/nadota/filters'

const filters = ref<FiltersObject>({
  gradeId: undefined,
  routeTypeId: undefined,
  busScheduleId: undefined,
  studentId: undefined
})

// Composables reactivos
const gradeId = computed(() => filters.value.gradeId)
const routeTypeId = computed(() => filters.value.routeTypeId)

const { optionsUrl: gradesUrl } = useGradesSelect()
const { optionsUrl: busSchedulesUrl } = useSelectBusSchedules(routeTypeId)
const { optionsUrl: studentsUrl } = useStudentsSelect(gradeId)

const filterConfig: DynamicFiltersConfig = {
  applyMode: 'auto',
  fields: [
    // Nivel 1: Grado
    createSelectAsyncField({
      key: 'gradeId',
      label: 'Grado',
      location: 'quick',
      optionsUrl: gradesUrl
    }),

    // Nivel 2: Tipo de Ruta (independiente)
    createSelectAsyncField({
      key: 'routeTypeId',
      label: 'Tipo de Ruta',
      location: 'quick',
      optionsUrl: computed(() => '/api/select/route-types')
    }),

    // Nivel 3: Horario de Bus (depende de routeTypeId)
    createSelectAsyncField({
      key: 'busScheduleId',
      label: 'Horario de Bus',
      location: 'quick',
      optionsUrl: busSchedulesUrl,  // Se actualiza cuando routeTypeId cambia
      dependsOn: 'routeTypeId',
      filterParam: 'route_type_id',
      optional: false
    }),

    // Nivel 4: Estudiante (depende de gradeId)
    createSelectAsyncField({
      key: 'studentId',
      label: 'Estudiante',
      location: 'quick',
      optionsUrl: studentsUrl,  // Se actualiza cuando gradeId cambia
      dependsOn: 'gradeId',
      filterParam: 'grade_id',
      optional: false
    })
  ]
}
```

## Ejemplo 3: Con Meilisearch

```ts
import { useStudentMeilisearchSelect } from '@/modules/shared/composables/selects'
import { createSelectMeilisearchField } from '@/modules/nadota/filters'
import type { DynamicFiltersConfig } from '@/modules/nadota/filters'

const meilisearchConfig = useStudentMeilisearchSelect()

const filterConfig: DynamicFiltersConfig = {
  applyMode: 'auto',
  fields: [
    createSelectMeilisearchField({
      key: 'studentId',
      label: 'Estudiante',
      location: 'quick',
      meilisearchComposable: meilisearchConfig,
      clearable: true
    })
  ]
}
```

## Ejemplo 4: Select Múltiple

```ts
import { useGradesSelect } from '@/modules/shared/composables/selects'
import { createSelectAsyncMultipleField } from '@/modules/nadota/filters'
import type { DynamicFiltersConfig } from '@/modules/nadota/filters'

const { optionsUrl: gradesUrl } = useGradesSelect()

const filterConfig: DynamicFiltersConfig = {
  applyMode: 'auto',
  fields: [
    createSelectAsyncMultipleField({
      key: 'gradeIds',
      label: 'Grados',
      location: 'quick',
      optionsUrl: gradesUrl,
      maxSelections: 5,
      clearable: true
    })
  ]
}
```

## Ejemplo 5: Combinando con otros tipos de filtros

```ts
import { useGradesSelect, useStudentsSelect } from '@/modules/shared/composables/selects'
import { createSelectAsyncField } from '@/modules/nadota/filters'
import type { DynamicFiltersConfig } from '@/modules/nadota/filters'

const gradeId = ref<number>()
const { optionsUrl: gradesUrl } = useGradesSelect()
const { optionsUrl: studentsUrl } = useStudentsSelect(gradeId)

const filterConfig: DynamicFiltersConfig = {
  applyMode: 'auto',
  debounceTime: 500,
  fields: [
    // Text filter
    {
      key: 'search',
      type: 'text',
      label: 'Buscar',
      location: 'quick',
      clearable: true
    },

    // Select con composable
    createSelectAsyncField({
      key: 'gradeId',
      label: 'Grado',
      location: 'quick',
      optionsUrl: gradesUrl,
      clearable: true
    }),

    // Date range
    {
      key: 'dateRange',
      type: 'dateRange',
      keyFrom: 'dateFrom',
      keyTo: 'dateTo',
      label: 'Rango de Fechas',
      location: 'quick',
      outputFormat: 'iso',
      clearable: true
    },

    // Select dependiente
    createSelectAsyncField({
      key: 'studentId',
      label: 'Estudiante',
      location: 'advanced',
      optionsUrl: studentsUrl,
      dependsOn: 'gradeId',
      filterParam: 'grade_id',
      clearable: true
    })
  ]
}
```

