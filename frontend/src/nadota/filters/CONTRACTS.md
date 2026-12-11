# Contratos de Filtros - Guía de Referencia

> Documentación de requisitos y comportamiento esperado para cada tipo de filtro

## 📚 Índice

- [¿Qué son los Contratos?](#qué-son-los-contratos)
- [Matriz de Requisitos](#matriz-de-requisitos)
- [Contratos Detallados](#contratos-detallados)
- [Validación en Desarrollo](#validación-en-desarrollo)
- [Errores Comunes](#errores-comunes)

---

## ¿Qué son los Contratos?

Los contratos definen el **"acuerdo"** entre tu código y el sistema de filtros:

- ✅ **Qué propiedades son OBLIGATORIAS**
- ✅ **Qué tipo de valor retorna**
- ✅ **Qué dependencias externas necesita**
- ✅ **Qué formato espera del API**

---

## Matriz de Requisitos

### Filtros Sin Requisitos Adicionales

Estos filtros funcionan solo con las propiedades base:

| Tipo | Props Opcionales | Retorna | Nullable |
|------|------------------|---------|----------|
| `text` | `maxLength`, `minLength`, `clearable` | `string` | ✅ |
| `number` | `min`, `max`, `step`, `clearable` | `number` | ✅ |
| `date` | `minDate`, `maxDate`, `clearable`, `outputFormat` | `DateValue \| string` | ✅ |
| `datetime` | `clearable`, `outputFormat` | `string` | ✅ |
| `checkbox` | `description` | `boolean` | ❌ |

### Filtros que Requieren Options

Estos filtros **DEBEN** tener un array de `options`:

| Tipo | Props Requeridas | Retorna | Nullable |
|------|------------------|---------|----------|
| `select` | `options[]` | `string \| number` | ✅ |
| `selectMultiple` | `options[]` | `Array<string \| number>` | ❌ |
| `toggle` | `options[]` | `string \| number \| Array` | ✅ |
| `tags` | `options[]` | `Array<string \| number>` | ❌ |
| `radio` | `options[]` | `string \| number` | ✅ |

**Formato de options:**
```typescript
options: [
  { label: 'Texto visible', value: 'valor' }
]
```

### Filtros que Requieren URL

Estos filtros **DEBEN** tener `optionsUrl`:

| Tipo | Props Requeridas | Retorna | API Response |
|------|------------------|---------|--------------|
| `selectAsync` | `optionsUrl` | `string \| number` | `[{ label, value }]` |
| `selectAsyncMultiple` | `optionsUrl` | `Array<string \| number>` | `[{ label, value }]` |

### Filtros Especiales

| Tipo | Props Requeridas | Notas Críticas |
|------|------------------|----------------|
| `dateRange` | `keyFrom`, `keyTo` | ⚠️ Usa `keyFrom`/`keyTo` en filtros, NO `key` |
| `selectMeilisearch` | `indexName`, `labelField`, `valueField` | Requiere Meilisearch configurado |
| `custom` | `component` | Componente debe implementar v-model |

---

## Contratos Detallados

### 📝 Text

```typescript
// ✅ Correcto - Sin requisitos adicionales
{
  key: 'search',
  type: 'text',
  label: 'Buscar',
  location: 'quick'
}

// ✅ Correcto - Con opcionales
{
  key: 'email',
  type: 'text',
  label: 'Email',
  location: 'quick',
  maxLength: 100,
  minLength: 5,
  clearable: true
}

// Retorna: string | undefined
filters.search // "texto del usuario" | undefined
```

---

### 🔢 Number

```typescript
// ✅ Correcto
{
  key: 'age',
  type: 'number',
  label: 'Edad',
  location: 'quick',
  min: 0,
  max: 120,
  step: 1
}

// Retorna: number | undefined
filters.age // 25 | undefined
```

---

### 📅 Date

```typescript
// ✅ Correcto - Sin formato (retorna DateValue)
{
  key: 'birthdate',
  type: 'date',
  label: 'Fecha de Nacimiento',
  location: 'quick'
}
// Retorna: DateValue | undefined

// ✅ Correcto - Con formato ISO
{
  key: 'startDate',
  type: 'date',
  label: 'Fecha de Inicio',
  location: 'quick',
  outputFormat: 'iso'  // 👈 Cambia el tipo de retorno
}
// Retorna: string | undefined
// Ejemplo: "2025-11-18"
```

**⚠️ Importante:** El `outputFormat` cambia el tipo retornado:

| outputFormat | Retorna | Ejemplo |
|--------------|---------|---------|
| `'object'` (default) | `DateValue` | `{ year: 2025, month: 11, day: 18 }` |
| `'iso'` o `'YYYY-MM-DD'` | `string` | `"2025-11-18"` |
| `'datetime-local'` | `string` | `"2025-11-18T00:00"` |

---

### 📆 DateRange

**⚠️ CRÍTICO:** Este filtro usa `keyFrom` y `keyTo`, NO `key`.

```typescript
// ✅ Correcto
{
  key: 'dateRange',      // Solo para identificación interna
  type: 'dateRange',
  keyFrom: 'startDate',  // 👈 ESTE es el key real en filters
  keyTo: 'endDate',      // 👈 ESTE es el key real en filters
  label: 'Período',
  location: 'quick',
  outputFormat: 'iso'
}

// El objeto de filtros tendrá:
filters = {
  startDate: '2025-11-01',  // 👈 Usa keyFrom
  endDate: '2025-11-18'     // 👈 Usa keyTo
  // dateRange NO existe aquí ❌
}

// ❌ ERROR COMÚN: Intentar acceder a filters.dateRange
console.log(filters.dateRange)  // undefined ❌

// ✅ CORRECTO: Acceder a keyFrom y keyTo
console.log(filters.startDate)  // "2025-11-01" ✅
console.log(filters.endDate)    // "2025-11-18" ✅
```

---

### 📋 Select

**Requisito:** DEBE tener array de `options`

```typescript
// ✅ Correcto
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

// ❌ Error - Falta options
{
  key: 'status',
  type: 'select',
  label: 'Estado',
  location: 'quick'
  // TypeScript error: Property 'options' is missing
}

// Retorna: string | number | undefined
filters.status // 1 | 0 | undefined
```

---

### 🌐 SelectAsync

**Requisito:** DEBE tener `optionsUrl`

**Contrato de API:** El endpoint DEBE retornar:
```json
[
  { "label": "Grado 1", "value": 1 },
  { "label": "Grado 2", "value": 2 }
]
```

```typescript
// ✅ Correcto - Simple
{
  key: 'gradeId',
  type: 'selectAsync',
  label: 'Grado',
  location: 'quick',
  optionsUrl: '/api/select/grades'  // 👈 REQUERIDO
}

// ✅ Correcto - Con dependencia
{
  key: 'classroomId',
  type: 'selectAsync',
  label: 'Aula',
  location: 'quick',
  optionsUrl: '/api/select/classrooms',
  dependsOn: 'gradeId',        // Campo del cual depende
  filterParam: 'grade_id'      // Parámetro en URL
}
// URL construida: /api/select/classrooms?grade_id=5

// ❌ Error - Falta optionsUrl
{
  key: 'gradeId',
  type: 'selectAsync',
  label: 'Grado',
  location: 'quick'
  // TypeScript error: Property 'optionsUrl' is missing
}

// Retorna: string | number | undefined
filters.gradeId // 5 | undefined
```

**Comportamiento con dependencias:**

| Condición | Comportamiento |
|-----------|----------------|
| `dependsOn` no definido | Carga opciones inmediatamente |
| `dependsOn` definido + campo vacío + `optional: false` | Select deshabilitado |
| `dependsOn` definido + campo vacío + `optional: true` | Carga opciones de optionsUrl |
| `dependsOn` definido + campo con valor | Carga con filtro |

---

### ☑️ SelectMultiple

**Requisito:** DEBE tener array de `options`

```typescript
// ✅ Correcto
{
  key: 'subjects',
  type: 'selectMultiple',
  label: 'Materias',
  location: 'quick',
  options: [
    { label: 'Matemáticas', value: 'math' },
    { label: 'Ciencias', value: 'science' }
  ],
  maxSelections: 5  // Opcional
}

// Retorna: Array<string | number> (NUNCA null/undefined)
filters.subjects // ['math', 'science'] | []
```

**⚠️ Importante:** A diferencia de `select`, **siempre retorna array** (vacío si no hay selección).

---

### 🔍 SelectMeilisearch

**Requisitos:** DEBE tener `indexName`, `labelField`, `valueField`

**Dependencia externa:** Requiere Meilisearch configurado

```typescript
// ✅ Correcto
{
  key: 'studentId',
  type: 'selectMeilisearch',
  label: 'Estudiante',
  location: 'quick',
  indexName: 'student',      // 👈 REQUERIDO
  labelField: 'full_name',   // 👈 REQUERIDO
  valueField: 'id',          // 👈 REQUERIDO
  useSchoolFilter: true
}

// ❌ Error - Faltan campos requeridos
{
  key: 'studentId',
  type: 'selectMeilisearch',
  label: 'Estudiante',
  location: 'quick',
  indexName: 'student'
  // TypeScript error: Properties 'labelField' and 'valueField' are missing
}

// Retorna: string | number | undefined
filters.studentId // 123 | undefined
```

**Requisitos del índice Meilisearch:**
- El índice debe existir
- Los campos `labelField` y `valueField` deben existir en el esquema
- Si `useSchoolFilter: true`, debe haber un campo `school_id` filterable

---

### 🔘 Toggle

**Requisito:** DEBE tener array de `options`

```typescript
// ✅ Correcto - Single select
{
  key: 'view',
  type: 'toggle',
  label: 'Vista',
  location: 'quick',
  options: [
    { label: 'Lista', value: 'list' },
    { label: 'Tarjetas', value: 'cards' }
  ],
  multiple: false  // Default
}
// Retorna: string | number | undefined

// ✅ Correcto - Multi select
{
  key: 'features',
  type: 'toggle',
  label: 'Características',
  location: 'quick',
  options: [
    { label: 'Feature A', value: 'a' },
    { label: 'Feature B', value: 'b' }
  ],
  multiple: true
}
// Retorna: Array<string | number>
```

---

### ☑️ Checkbox

**Sin requisitos adicionales**

```typescript
// ✅ Correcto
{
  key: 'isActive',
  type: 'checkbox',
  label: 'Solo activos',
  location: 'advanced',
  description: 'Mostrar solo estudiantes activos'  // Opcional
}

// Retorna: boolean (NUNCA null/undefined)
filters.isActive // true | false
```

**⚠️ Importante:** Siempre retorna `boolean`. Valor por defecto: `false`

---

### 🔘 Radio

**Requisito:** DEBE tener array de `options`

```typescript
// ✅ Correcto
{
  key: 'sortOrder',
  type: 'radio',
  label: 'Orden',
  location: 'advanced',
  options: [
    { label: 'Ascendente', value: 'asc' },
    { label: 'Descendente', value: 'desc' }
  ]
}

// Retorna: string | number | undefined
filters.sortOrder // 'asc' | 'desc' | undefined
```

---

### 🎨 Custom

**Requisito:** DEBE tener `component`

**Contrato del componente:**
```vue
<script setup lang="ts">
// El componente DEBE aceptar estas props:
defineProps<{
  modelValue: any
  field: FilterFieldConfig
}>()

// El componente DEBE emitir este evento:
const emit = defineEmits<{
  'update:modelValue': [value: any]
}>()
</script>
```

```typescript
import CustomComponent from './CustomComponent.vue'
import { markRaw } from 'vue'

// ✅ Correcto
{
  key: 'customField',
  type: 'custom',
  label: 'Campo Personalizado',
  location: 'advanced',
  component: markRaw(CustomComponent),  // 👈 REQUERIDO
  props: {
    customProp: 'valor'
  }
}

// ❌ Error - Falta component
{
  key: 'customField',
  type: 'custom',
  label: 'Campo Personalizado',
  location: 'advanced'
  // TypeScript error: Property 'component' is missing
}

// Retorna: any (según el componente)
filters.customField // cualquier tipo
```

---

## Validación en Desarrollo

### Helper de Validación

Puedes usar este helper para validar configuraciones en tiempo de desarrollo:

```typescript
import type { FilterFieldConfig } from '@/modules/nadota/filters'

function validateFilterConfig(field: FilterFieldConfig): void {
  // Select types require options
  if (['select', 'selectMultiple', 'toggle', 'tags', 'radio'].includes(field.type)) {
    if (!('options' in field) || !field.options?.length) {
      console.error(`❌ ${field.type} requires non-empty 'options' array`, field)
    }
  }

  // Async select types require optionsUrl
  if (['selectAsync', 'selectAsyncMultiple'].includes(field.type)) {
    if (!('optionsUrl' in field) || !field.optionsUrl) {
      console.error(`❌ ${field.type} requires 'optionsUrl'`, field)
    }
  }

  // DateRange requires keyFrom and keyTo
  if (field.type === 'dateRange') {
    if (!('keyFrom' in field) || !('keyTo' in field)) {
      console.error(`❌ dateRange requires 'keyFrom' and 'keyTo'`, field)
    }
  }

  // SelectMeilisearch requires index config
  if (field.type === 'selectMeilisearch') {
    if (!('indexName' in field) || !('labelField' in field) || !('valueField' in field)) {
      console.error(`❌ selectMeilisearch requires 'indexName', 'labelField', and 'valueField'`, field)
    }
  }

  // Custom requires component
  if (field.type === 'custom') {
    if (!('component' in field) || !field.component) {
      console.error(`❌ custom requires 'component'`, field)
    }
  }
}

// Uso:
const config: DynamicFiltersConfig = {
  fields: [/* ... */]
}

// Validar en desarrollo
if (import.meta.env.DEV) {
  config.fields.forEach(validateFilterConfig)
}
```

---

## Errores Comunes

### ❌ Error 1: Usar `key` en lugar de `keyFrom`/`keyTo` para DateRange

```typescript
// ❌ INCORRECTO
{
  key: 'dateRange',
  type: 'dateRange',
  label: 'Período',
  // ...
}

// Intento de acceso
filters.dateRange  // undefined ❌

// ✅ CORRECTO
{
  key: 'dateRange',
  type: 'dateRange',
  keyFrom: 'startDate',
  keyTo: 'endDate',
  // ...
}

// Acceso correcto
filters.startDate  // "2025-11-01" ✅
filters.endDate    // "2025-11-18" ✅
```

### ❌ Error 2: Olvidar `options` en Select

```typescript
// ❌ INCORRECTO - TypeScript error
{
  key: 'status',
  type: 'select',
  label: 'Estado',
  location: 'quick'
  // Falta options
}

// ✅ CORRECTO
{
  key: 'status',
  type: 'select',
  label: 'Estado',
  location: 'quick',
  options: [
    { label: 'Activo', value: 1 }
  ]
}
```

### ❌ Error 3: Olvidar `optionsUrl` en SelectAsync

```typescript
// ❌ INCORRECTO - TypeScript error
{
  key: 'gradeId',
  type: 'selectAsync',
  label: 'Grado',
  location: 'quick'
  // Falta optionsUrl
}

// ✅ CORRECTO
{
  key: 'gradeId',
  type: 'selectAsync',
  label: 'Grado',
  location: 'quick',
  optionsUrl: '/api/select/grades'
}
```

### ❌ Error 4: API retorna formato incorrecto

```typescript
// ❌ INCORRECTO - API response
{
  "data": [
    { "name": "Grado 1", "id": 1 }  // No usa 'label' y 'value'
  ]
}

// ✅ CORRECTO - API response
{
  "data": [
    { "label": "Grado 1", "value": 1 }
  ]
}

// O usa transformación en el backend:
app.get('/api/select/grades', async (req, res) => {
  const grades = await fetchGrades()
  const formatted = grades.map(g => ({
    label: g.name,   // Transform 'name' to 'label'
    value: g.id      // Transform 'id' to 'value'
  }))
  res.json(formatted)
})
```

### ❌ Error 5: Asumir que SelectMultiple puede ser null

```typescript
// ❌ INCORRECTO
if (filters.subjects === null) {  // Nunca será null
  // ...
}

// ✅ CORRECTO
if (filters.subjects.length === 0) {  // Siempre es array
  // ...
}
```

### ❌ Error 6: No usar `markRaw()` con Custom component

```typescript
import CustomComponent from './CustomComponent.vue'
import { markRaw } from 'vue'

// ❌ INCORRECTO - Puede causar problemas de reactividad
{
  key: 'custom',
  type: 'custom',
  component: CustomComponent
}

// ✅ CORRECTO - Usa markRaw para componentes
{
  key: 'custom',
  type: 'custom',
  component: markRaw(CustomComponent)
}
```

---

## Checklist de Validación

Antes de usar un filtro, verifica:

- [ ] ¿El tipo requiere `options`? → Agregado
- [ ] ¿El tipo requiere `optionsUrl`? → Agregado
- [ ] ¿El tipo requiere configuración de Meilisearch? → Configurado
- [ ] ¿Uso `dateRange`? → Uso `keyFrom`/`keyTo`, no `key`
- [ ] ¿El API retorna el formato correcto? → `[{ label, value }]`
- [ ] ¿Uso `custom`? → Componente implementa v-model
- [ ] ¿Uso `dependsOn`? → Campo dependiente existe en config
- [ ] ¿Uso `outputFormat` en fechas? → Tipo de retorno cambia

---

**Última actualización:** 2025-11-18 (v1.1.0)
**Desarrollado con ❤️ para SchoolAid**
