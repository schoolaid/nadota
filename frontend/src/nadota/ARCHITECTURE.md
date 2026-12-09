# Arquitectura del Módulo Nadota

## 🎯 Objetivo

Nadota es un sistema genérico y desacoplado para interactuar con cualquier API en la aplicación. Proporciona abstracciones reutilizables que separan la lógica de negocio de la presentación.

## 📁 Estructura de Carpetas

```
src/modules/nadota/
├── composables/          # Lógica reutilizable con TanStack Query
│   ├── crud/            # Composables CRUD (useShow, useIndex, useStore, etc.)
│   └── utilities/       # Utilidades (usePagination, useSort)
│
├── components/          # Componentes wrapper declarativos
│   ├── NadotaShow.vue   # Wrapper para show con slots
│   └── index.ts         # Exportaciones
│
├── views/               # Vistas completas pre-construidas
│   ├── ShowView.vue     # Vista show completa y lista para usar
│   ├── IndexView.vue    # Vista index con tabla y paginación
│   ├── CreateView.vue   # Vista de creación con formulario
│   └── EditView.vue     # Vista de edición
│
├── wrappers/            # Wrappers que gestionan lógica API/estado
│   ├── ShowWrapper.vue  # Maneja fetching, loading, errors para show
│   ├── IndexWrapper.vue # Maneja paginación, filtros, sorting
│   └── FormWrapper.vue  # Maneja validación, submit, errors
│
├── fields/              # Componentes de campo genéricos
│   ├── display/         # Campos para mostrar datos (read-only)
│   │   ├── TextField.vue
│   │   ├── DateField.vue
│   │   ├── BooleanField.vue
│   │   └── ...
│   ├── input/           # Campos para input/forms
│   │   ├── TextInput.vue
│   │   ├── DateInput.vue
│   │   └── ...
│   └── index.ts         # Sistema de auto-carga de componentes
│
├── filters/             # Componentes de filtro
│   ├── TextFilter.vue
│   ├── DateRangeFilter.vue
│   ├── SelectFilter.vue
│   └── FilterBar.vue    # Contenedor de filtros
│
├── layouts/             # Layouts para vistas
│   ├── ShowLayout.vue   # Layout típico para show (header, body, footer)
│   ├── IndexLayout.vue  # Layout con sidebar de filtros
│   └── FormLayout.vue   # Layout para formularios
│
├── loaders/             # Componentes de loading/estados
│   ├── LoaderShow.vue
│   ├── SkeletonTable.vue
│   ├── SkeletonForm.vue
│   └── RefreshButton.vue
│
├── hooks/               # Custom hooks especializados
│   ├── useFieldLoader.ts      # Auto-carga de componentes de campo
│   ├── useFormValidation.ts   # Validación de formularios
│   └── useResourceConfig.ts   # Configuración de recursos
│
├── interfaces/          # Tipos y contratos TypeScript
│   ├── BaseRepository.ts
│   ├── ApiResponses.ts
│   └── responses/
│
├── types/               # Tipos específicos de Nadota
│   ├── FieldConfig.ts   # Configuración de campos
│   ├── ViewConfig.ts    # Configuración de vistas
│   └── LayoutConfig.ts  # Configuración de layouts
│
├── utils/               # Utilidades generales
│   ├── errorHandler.ts
│   └── formErrorHandler.ts
│
└── index.ts             # Exportación principal
```

## 🏗️ Capas de Arquitectura

### 1. **Capa de Dominio** (interfaces/ + types/)
Define los contratos y tipos que toda la aplicación debe seguir.

**Responsabilidades:**
- Interfaces de repositorios (`BaseRepository`)
- Tipos de respuestas API (`ApiResponse`, `ApiIndexResponse`)
- Tipos de configuración (`FieldConfig`, `ViewConfig`)

**Ejemplo:**
```ts
interface BaseRepository<T> {
  modelKey: () => string
  show?: (id: number) => Promise<AxiosResponse<ApiResponse<T>>>
  index?: (params?: QueryParams) => Promise<AxiosResponse<ApiIndexResponse<T>>>
}
```

### 2. **Capa de Aplicación** (composables/ + hooks/)
Lógica de negocio reutilizable y state management.

**composables/**: Wrappers de TanStack Query genéricos
- No conocen nada de UI
- Totalmente reutilizables
- Type-safe

**hooks/**: Lógica especializada de Nadota
- `useFieldLoader`: Carga dinámica de componentes
- `useFormValidation`: Validación centralizada
- `useResourceConfig`: Parser de configuración del backend

**Ejemplo:**
```ts
// composables/crud/useShow.ts - Genérico
export function useShow<T>(id, repository) {
  return useQuery(...)
}

// hooks/useFieldLoader.ts - Especializado para Nadota
export function useFieldLoader(fieldConfig) {
  // Lógica para cargar componentes dinámicamente
}
```

### 3. **Capa de Presentación**

#### a) **Components (Wrappers Declarativos)**
Componentes simples con slots, mínima lógica.

```vue
<!-- NadotaShow.vue -->
<template>
  <slot name="loading" v-if="isLoading" />
  <slot name="error" v-else-if="isError" />
  <slot name="default" v-else :data="data" />
</template>
```

#### b) **Wrappers (Gestión de Estado/API)**
Gestionan la interacción con API, loading, errors, pero delegan UI a slots.

```vue
<!-- ShowWrapper.vue -->
<script setup>
const { data, isLoading, error } = useShow(props.id, props.repository)
const { loadField } = useFieldLoader()
</script>
<template>
  <div>
    <LoaderShow v-if="isLoading" />
    <ErrorDisplay v-else-if="error" />
    <slot v-else :data="data" :loadField="loadField" />
  </div>
</template>
```

#### c) **Views (Vistas Completas)**
Vistas pre-construidas listas para usar, componen wrappers + layouts + fields.

```vue
<!-- ShowView.vue -->
<template>
  <ShowWrapper :id="id" :repository="repository">
    <template #default="{ data, loadField }">
      <ShowLayout>
        <component 
          v-for="field in data.fields"
          :is="loadField(field.type)"
          :field="field"
        />
      </ShowLayout>
    </template>
  </ShowWrapper>
</template>
```

#### d) **Fields (Componentes de Campo)**
Componentes específicos para cada tipo de dato.

**display/**: Solo mostrar (read-only)
**input/**: Para formularios (editable)

```vue
<!-- fields/display/TextField.vue -->
<template>
  <FieldItem :label="field.label">
    {{ field.value || '--' }}
  </FieldItem>
</template>
```

#### e) **Layouts**
Estructuras de página reutilizables.

```vue
<!-- ShowLayout.vue -->
<template>
  <div class="show-layout">
    <header><slot name="header" /></header>
    <main><slot /></main>
    <footer><slot name="footer" /></footer>
  </div>
</template>
```

### 4. **Capa de Infraestructura** (en módulos específicos)
Esta capa vive en módulos como `resources`, `students`, etc.

**Responsabilidades:**
- Implementar `BaseRepository` para APIs específicas
- Adaptar respuestas del backend al formato de Nadota
- Mapear configuraciones específicas

**Ejemplo:**
```ts
// src/modules/resources/infrastructure/ApiResourceRepository.ts
export const ApiResourceRepository: BaseRepository<Resource> = {
  modelKey: () => 'resources',
  show: async (id) => {
    const { data } = await Api.get(`/nadota-api/resources/${id}`)
    return data
  }
}
```

## 🔄 Flujo de Datos

```
Usuario interactúa con Vista
         ↓
Vista usa Wrapper/Component
         ↓
Wrapper usa Composable (useShow, useIndex)
         ↓
Composable usa Repository
         ↓
Repository hace request a API
         ↓
Response se transforma en la capa de infraestructura
         ↓
Composable cachea con TanStack Query
         ↓
Wrapper pasa datos a Vista via slots
         ↓
Vista renderiza Fields/Components
```

## 📦 Sistema de Auto-Carga de Componentes

### Hook: `useFieldLoader`

```ts
// hooks/useFieldLoader.ts
export function useFieldLoader(basePath = 'display') {
  const loadField = (fieldType: string) => {
    return defineAsyncComponent(() => 
      import(`../fields/${basePath}/${fieldType}Field.vue`)
    )
  }
  
  return { loadField }
}
```

### Uso en Vistas

```vue
<script setup>
const { loadField } = useFieldLoader('display')
</script>

<template>
  <component 
    v-for="field in fields"
    :is="loadField(field.type)" 
    :field="field"
  />
</template>
```

## 🎨 Separación de Responsabilidades

| Capa | Conoce API | Conoce UI | Lógica de Negocio | Reutilizable |
|------|------------|-----------|-------------------|--------------|
| **Interfaces** | ❌ | ❌ | ❌ | ✅ 100% |
| **Types** | ❌ | ❌ | ❌ | ✅ 100% |
| **Composables** | ✅ | ❌ | ✅ | ✅ 100% |
| **Hooks** | ⚠️ Mínimo | ⚠️ Mínimo | ✅ | ✅ 90% |
| **Components** | ❌ | ✅ | ❌ | ✅ 100% |
| **Wrappers** | ⚠️ Vía props | ✅ | ✅ | ✅ 80% |
| **Fields** | ❌ | ✅ | ❌ | ✅ 100% |
| **Layouts** | ❌ | ✅ | ❌ | ✅ 100% |
| **Views** | ⚠️ Vía props | ✅ | ⚠️ Composición | ✅ 70% |
| **Loaders** | ❌ | ✅ | ❌ | ✅ 100% |
| **Filters** | ❌ | ✅ | ⚠️ Emit events | ✅ 90% |

## 🚀 Ejemplos de Uso

### Uso Básico (Solo Composable)

```ts
// En cualquier componente
const studentId = ref(1)
const { data: student, isLoading } = useShow(
  studentId, 
  ApiStudentRepository
)
```

### Uso con Wrapper

```vue
<ShowWrapper :id="studentId" :repository="ApiStudentRepository">
  <template #default="{ data }">
    <h1>{{ data.name }}</h1>
  </template>
</ShowWrapper>
```

### Uso con Vista Pre-construida

```vue
<ShowView 
  :id="studentId" 
  :repository="ApiStudentRepository"
  :field-config="studentFieldConfig"
/>
```

### Uso Personalizado con Auto-carga

```vue
<script setup>
const { data } = useShow(id, repository)
const { loadField } = useFieldLoader('display')
</script>

<template>
  <ShowLayout>
    <component 
      v-for="field in data.fields"
      :is="loadField(field.type)"
      :field="field"
    />
  </ShowLayout>
</template>
```

## 🔌 Integración con Módulos Específicos

Cada módulo (resources, students, etc.) solo necesita:

1. **Implementar el repository**
```ts
export const ApiStudentRepository: BaseRepository<Student> = {
  modelKey: () => 'students',
  show: async (id) => { /* ... */ }
}
```

2. **Usar los componentes/composables de Nadota**
```vue
<ShowView 
  :repository="ApiStudentRepository" 
  :id="route.params.id"
/>
```

3. **Opcionalmente: Crear componentes personalizados**
```vue
<!-- src/modules/students/fields/StudentGradeField.vue -->
<template>
  <div>Custom student grade display</div>
</template>
```

## ✅ Principios de Diseño

1. **Desacoplamiento**: Nadota no conoce APIs específicas
2. **Composición**: Componentes pequeños y componibles
3. **Type Safety**: TypeScript en toda la stack
4. **Flexibilidad**: Tres niveles de uso (composables, wrappers, vistas)
5. **Performance**: Lazy loading, code splitting, memoización
6. **Developer Experience**: Auto-completado, documentación inline
7. **Sostenibilidad**: Fácil de extender sin romper código existente

## 🎯 Próximos Pasos

1. ✅ Crear estructura de carpetas
2. 📝 Crear `useFieldLoader` hook
3. 🎨 Crear componentes de campo base (TextField, DateField, etc.)
4. 🔧 Crear ShowWrapper
5. 📄 Crear ShowView
6. 🧪 Testear con módulo resources
7. 📚 Documentar patrones de uso
