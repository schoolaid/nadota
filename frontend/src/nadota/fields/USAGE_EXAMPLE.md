# Ejemplo de Uso del Sistema de Fields

## Ejemplo Completo: Vista Index con Auto-carga de Fields

```vue
<script setup lang="ts">
import { useIndex } from '@/modules/nadota'
import { useFieldLoader } from '@/modules/nadota/hooks/useFieldLoader'
import { FieldType, FieldMode } from '@/modules/nadota/types/FieldType'
import type { FieldConfig } from '@/modules/nadota/types/FieldConfig'
import { ApiStudentRepository } from '@/modules/students/infrastructure/ApiStudentRepository'
import { Table, TableHead, TableHeader, TableRow, TableBody, TableCell } from '@components/ui/table'

// Configuración de campos para la tabla
const fields: FieldConfig[] = [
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
    sortable: true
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
]

// Obtener datos
const { items: students, isLoading } = useIndex(ApiStudentRepository)

// Cargar componentes de fields
const { loadField } = useFieldLoader({ defaultMode: FieldMode.INDEX })

// Función para combinar field config con data
function getFieldWithValue(field: FieldConfig, student: any): FieldConfig {
  return {
    ...field,
    value: student[field.key]
  }
}
</script>

<template>
  <div>
    <!-- Loader -->
    <div v-if="isLoading" class="p-8">
      <p>Cargando...</p>
    </div>

    <!-- Tabla -->
    <Table v-else>
      <TableHeader>
        <TableRow>
          <TableHead v-for="field in fields" :key="field.id">
            {{ field.label }}
          </TableHead>
        </TableRow>
      </TableHeader>

      <TableBody>
        <TableRow v-for="student in students" :key="student.id">
          <TableCell v-for="field in fields" :key="field.id">
            <!-- Auto-carga del componente basado en el tipo -->
            <component
              :is="loadField(field.type)"
              :field="getFieldWithValue(field, student)"
            />
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>
  </div>
</template>
```

## Ejemplo: Cargar Múltiples Modos

```vue
<script setup lang="ts">
import { useFieldLoader } from '@/modules/nadota/hooks/useFieldLoader'
import { FieldType, FieldMode } from '@/modules/nadota/types/FieldType'
import type { FieldConfig } from '@/modules/nadota/types/FieldConfig'

const field: FieldConfig = {
  id: '1',
  key: 'name',
  label: 'Nombre',
  type: FieldType.TEXT,
  value: 'Juan Pérez'
}

// Cargar componentes para diferentes modos
const { loadField } = useFieldLoader()

const IndexComponent = loadField(FieldType.TEXT, FieldMode.INDEX)
const ShowComponent = loadField(FieldType.TEXT, FieldMode.SHOW)
const FormComponent = loadField(FieldType.TEXT, FieldMode.FORM)
</script>

<template>
  <div class="space-y-4">
    <!-- Modo INDEX (compacto) -->
    <div class="border p-2">
      <p class="text-xs text-muted-foreground mb-1">Modo INDEX:</p>
      <component :is="IndexComponent" :field="field" />
    </div>

    <!-- Modo SHOW (con label) -->
    <div class="border p-4">
      <p class="text-xs text-muted-foreground mb-2">Modo SHOW:</p>
      <component :is="ShowComponent" :field="field" />
    </div>

    <!-- Modo FORM (editable) -->
    <div class="border p-4">
      <p class="text-xs text-muted-foreground mb-2">Modo FORM:</p>
      <component :is="FormComponent" :field="field" v-model="field.value" />
    </div>
  </div>
</template>
```

## Ejemplo: Uso con Configuración Dinámica del Backend

```vue
<script setup lang="ts">
import { useFieldLoader } from '@/modules/nadota/hooks/useFieldLoader'
import { FieldMode } from '@/modules/nadota/types/FieldType'
import type { FieldConfig } from '@/modules/nadota/types/FieldConfig'

// Supongamos que el backend retorna esta configuración
const fieldsFromBackend: FieldConfig[] = [
  {
    id: '1',
    key: 'name',
    label: 'Nombre Completo',
    type: 'text',  // ⚠️ Como string desde backend
    value: 'María García',
    required: true,
    sortable: true
  },
  {
    id: '2',
    key: 'salary',
    label: 'Salario',
    type: 'currency',
    value: 50000,
    componentProps: {
      currency: '€'
    }
  }
]

const { loadFieldFromConfig } = useFieldLoader()
</script>

<template>
  <div class="space-y-2">
    <div v-for="field in fieldsFromBackend" :key="field.id">
      <!-- Carga automática basada en la configuración completa -->
      <component
        :is="loadFieldFromConfig(field, FieldMode.SHOW)"
        :field="field"
      />
    </div>
  </div>
</template>
```

## Ejemplo: Precarga de Componentes

```ts
import { onMounted } from 'vue'
import { useFieldLoader } from '@/modules/nadota/hooks/useFieldLoader'
import { FieldType, FieldMode } from '@/modules/nadota/types/FieldType'

const { preloadFields } = useFieldLoader()

// Precargar componentes al montar
onMounted(async () => {
  // Precargar todos los fields que se usarán en la tabla
  await preloadFields(
    [
      FieldType.TEXT,
      FieldType.EMAIL,
      FieldType.NUMBER,
      FieldType.BOOLEAN,
      FieldType.DATETIME
    ],
    FieldMode.INDEX
  )

  console.log('Componentes precargados!')
})
```

## Ejemplo: Adaptador desde API Legacy

```ts
import type { FieldConfig } from '@/modules/nadota/types/FieldConfig'
import { FieldType } from '@/modules/nadota/types/FieldType'
import type { ResourceField } from '@/modules/resources/interfaces/ResourceField'

/**
 * Adapter para convertir ResourceField (legacy) a FieldConfig (Nadota)
 */
export function adaptResourceFieldToNadota(resourceField: ResourceField): FieldConfig {
  // Mapeo de tipos legacy a Nadota
  const typeMap: Record<string, FieldType> = {
    'text': FieldType.TEXT,
    'textarea': FieldType.TEXTAREA,
    'number': FieldType.NUMBER,
    'email': FieldType.EMAIL,
    'url': FieldType.URL,
    'date': FieldType.DATE,
    'datetime': FieldType.DATETIME,
    'belongsTo': FieldType.BELONGS_TO,
    'select': FieldType.SELECT,
    'hidden': FieldType.HIDDEN,
    // ... más mapeos
  }

  return {
    id: resourceField.id,
    key: resourceField.key,
    label: resourceField.label,
    type: typeMap[resourceField.type] || FieldType.TEXT,
    value: resourceField.value,
    required: resourceField.required,
    disabled: resourceField.disabled,
    placeholder: resourceField.placeholder,
    sortable: resourceField.sortable,
    visibility: {
      index: resourceField.showOnIndex,
      show: resourceField.showOnDetail,
      form: resourceField.showOnCreation || resourceField.showOnUpdate,
      create: resourceField.showOnCreation,
      edit: resourceField.showOnUpdate
    },
    options: resourceField.options,
    componentProps: resourceField.props
  }
}

// Uso:
const legacyFields: ResourceField[] = [/* ... */]
const nadotaFields: FieldConfig[] = legacyFields.map(adaptResourceFieldToNadota)
```
