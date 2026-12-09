# Guía de Configuración Avanzada - DynamicFilters

Esta guía explica en detalle todas las opciones de configuración disponibles para el componente `DynamicFilters`.

## 📋 Tabla de Configuraciones

| Propiedad | Tipo | Default | Descripción |
|-----------|------|---------|-------------|
| `fields` | `FilterFieldConfig[]` | `[]` | Array de configuraciones de campos de filtro |
| `applyMode` | `'auto' \| 'manual'` | `'auto'` | Modo de aplicación de filtros |
| `debounceTime` | `number` | `0` | Tiempo de espera en ms antes de aplicar (solo en modo auto) |
| `showApplyButton` | `boolean` | Ver nota* | Si mostrar el botón "Aplicar" |
| `showClearButton` | `boolean` | `true` | Si mostrar el botón "Limpiar" |
| `applyOnClear` | `boolean` | `true` | Si aplicar filtros automáticamente al limpiar |
| `applyButtonText` | `string` | `'Aplicar'` | Texto del botón aplicar |
| `clearButtonText` | `string` | `'Limpiar'` | Texto del botón limpiar |
| `advancedFiltersTitle` | `string` | `'Filtros Avanzados'` | Título del dropdown de filtros avanzados |
| `showActiveFiltersCount` | `boolean` | `true` | Si mostrar contador de filtros activos |
| `containerClass` | `string` | `''` | Clase CSS para el contenedor |
| `quickFiltersClass` | `string` | `''` | Clase CSS para la barra de filtros rápidos |

**Nota***: `showApplyButton` tiene un valor por defecto condicional:
- En modo `'manual'`: `true` (muestra el botón)
- En modo `'auto'`: `false` (oculta el botón)

## 🎯 Casos de Uso Comunes

### 1. Búsqueda en Tiempo Real con Debounce

**Escenario**: Campo de búsqueda que consulta al servidor mientras el usuario escribe, pero espera a que termine de escribir para no hacer demasiadas peticiones.

```typescript
const config: DynamicFiltersConfig = {
  applyMode: 'auto',
  debounceTime: 500,  // Espera 500ms después del último cambio
  showApplyButton: false,  // No necesitamos botón en búsqueda en tiempo real
  showClearButton: true,   // Mantener botón de limpiar

  fields: [
    {
      key: 'search',
      type: 'text',
      label: 'Buscar',
      placeholder: 'Buscar estudiantes...',
      location: 'quick',
      clearable: true
    }
  ]
}
```

**Beneficios**:
- ✅ No hace peticiones mientras el usuario escribe
- ✅ Espera a que termine de escribir
- ✅ Mejor experiencia de usuario
- ✅ Menos carga en el servidor

---

### 2. Filtros Avanzados con Aplicación Manual

**Escenario**: Múltiples filtros donde el usuario configura varios antes de buscar (para evitar múltiples búsquedas innecesarias).

```typescript
const config: DynamicFiltersConfig = {
  applyMode: 'manual',
  showApplyButton: true,
  showClearButton: true,
  applyOnClear: false,  // No buscar automáticamente al limpiar

  applyButtonText: 'Buscar Estudiantes',
  clearButtonText: 'Resetear Filtros',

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
      location: 'quick',
      optionsUrl: '/api/select/grades'
    },
    {
      key: 'status',
      type: 'select',
      label: 'Estado',
      location: 'advanced',
      options: [
        { label: 'Activo', value: 1 },
        { label: 'Inactivo', value: 0 }
      ]
    }
  ]
}
```

**Beneficios**:
- ✅ Usuario configura todos los filtros
- ✅ Una sola búsqueda cuando hace clic en "Buscar"
- ✅ No búsquedas innecesarias
- ✅ Control total del usuario

---

### 3. UI Minimalista - Búsqueda Instantánea

**Escenario**: Interfaz limpia sin botones, todo se aplica automáticamente con debounce.

```typescript
const config: DynamicFiltersConfig = {
  applyMode: 'auto',
  debounceTime: 300,

  // Ocultar todos los botones
  showApplyButton: false,
  showClearButton: false,

  fields: [
    {
      key: 'query',
      type: 'text',
      label: 'Buscar',
      placeholder: 'Búsqueda instantánea...',
      location: 'quick',
      clearable: true  // Cada campo tiene su X para limpiar
    },
    {
      key: 'category',
      type: 'toggle',
      label: 'Categoría',
      location: 'quick',
      options: [
        { label: 'Todo', value: 'all' },
        { label: 'Favoritos', value: 'favorites' }
      ]
    }
  ]
}
```

**Beneficios**:
- ✅ UI super limpia
- ✅ Búsqueda instantánea
- ✅ No botones que ocupen espacio
- ✅ Perfecto para filtros simples

---

### 4. Híbrido - Auto con Botón de Aplicar

**Escenario**: Búsqueda automática pero con opción de aplicar manualmente también (lo mejor de ambos mundos).

```typescript
const config: DynamicFiltersConfig = {
  applyMode: 'auto',
  debounceTime: 500,

  // Mostrar botón "Aplicar" aunque sea modo auto
  showApplyButton: true,
  showClearButton: true,

  fields: [
    {
      key: 'search',
      type: 'text',
      label: 'Buscar',
      location: 'quick',
      clearable: true
    },
    {
      key: 'filters',
      type: 'selectAsync',
      label: 'Filtro',
      location: 'advanced',
      optionsUrl: '/api/select/filters'
    }
  ]
}
```

**Beneficios**:
- ✅ Búsqueda automática con debounce
- ✅ Opción de aplicar manualmente sin esperar
- ✅ Flexibilidad para el usuario
- ✅ Combina lo mejor de ambos modos

---

### 5. Modo Manual con Auto-apply al Limpiar

**Escenario**: Aplicación manual pero limpieza automática (resetea la vista inmediatamente).

```typescript
const config: DynamicFiltersConfig = {
  applyMode: 'manual',

  showApplyButton: true,
  showClearButton: true,

  // Al limpiar, aplicar inmediatamente (mostrar todo sin filtros)
  applyOnClear: true,

  fields: [
    {
      key: 'status',
      type: 'tags',
      label: 'Estado',
      location: 'quick',
      options: [
        { label: 'Pendiente', value: 0 },
        { label: 'Aprobado', value: 1 }
      ]
    }
  ]
}
```

**Beneficios**:
- ✅ Control manual al aplicar filtros
- ✅ Reset rápido al limpiar
- ✅ Mejor UX para limpiar filtros
- ✅ Ver resultados sin filtros inmediatamente

---

## 🔧 Configuración de Debounce

### ¿Qué es Debounce?

Debounce es una técnica que retrasa la ejecución de una función hasta que haya pasado cierto tiempo desde la última vez que fue invocada.

### ¿Cuándo Usar Debounce?

**SÍ usar debounce cuando**:
- ✅ Tienes campos de texto que el usuario escribe
- ✅ La búsqueda es costosa (consulta a base de datos, API externa, etc.)
- ✅ Quieres evitar múltiples llamadas innecesarias
- ✅ Tienes búsqueda en tiempo real

**NO usar debounce cuando**:
- ❌ Los filtros son selectores o toggles (cambios discretos)
- ❌ La búsqueda es muy rápida (caché, búsqueda local)
- ❌ Usas modo manual (el debounce no aplica en modo manual)
- ❌ Quieres respuesta inmediata

### Valores Recomendados

```typescript
// Sin debounce (respuesta instantánea)
debounceTime: 0

// Debounce ligero (200-300ms) - Para búsquedas rápidas
debounceTime: 250

// Debounce medio (400-600ms) - Recomendado para la mayoría de casos
debounceTime: 500

// Debounce pesado (800-1000ms) - Para búsquedas muy costosas
debounceTime: 1000
```

### Ejemplo Comparativo

```typescript
// ❌ MAL: Sin debounce en búsqueda de texto
{
  applyMode: 'auto',
  debounceTime: 0,  // Hace petición con cada letra
  fields: [
    { key: 'search', type: 'text', location: 'quick' }
  ]
}
// Usuario escribe "estudiante" = 10 peticiones al servidor! 😱

// ✅ BIEN: Con debounce
{
  applyMode: 'auto',
  debounceTime: 500,  // Espera a que termine de escribir
  fields: [
    { key: 'search', type: 'text', location: 'quick' }
  ]
}
// Usuario escribe "estudiante" = 1 petición al servidor! 🎉
```

---

## 🎨 Control de Botones

### Matriz de Decisión

| Modo | Debounce | showApplyButton | showClearButton | Uso Recomendado |
|------|----------|-----------------|-----------------|-----------------|
| `auto` | `0` | `false` | `true` | Filtros simples con respuesta instantánea |
| `auto` | `> 0` | `false` | `true` | Búsqueda en tiempo real con texto |
| `auto` | `> 0` | `true` | `true` | Búsqueda auto + opción manual |
| `manual` | N/A | `true` | `true` | Filtros complejos, múltiples campos |
| `manual` | N/A | `true` | `false` | Solo aplicar, sin opción de limpiar |
| `auto` | `> 0` | `false` | `false` | UI minimalista, búsqueda instantánea |

### Ejemplos Visuales

```
┌─────────────────────────────────────────────────────┐
│ [Buscar...] [▼ Grado] [Desde] - [Hasta]  [Limpiar] │  ← auto, sin botón aplicar
└─────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────┐
│ [Buscar...] [▼ Grado] [Desde] - [Hasta]  [Aplicar] [Limpiar] │  ← manual, ambos botones
└────────────────────────────────────────────────────────────┘

┌───────────────────────────────┐
│ [Búsqueda instantánea...]     │  ← auto, sin botones
└───────────────────────────────┘
```

---

## 💡 Tips y Mejores Prácticas

### 1. Combina debounceTime con Indicador de Carga

```vue
<script setup lang="ts">
const isLoading = ref(false)
const filters = ref({})

const config: DynamicFiltersConfig = {
  applyMode: 'auto',
  debounceTime: 500
  // ...
}

const handleApply = async () => {
  isLoading.value = true
  try {
    await fetchData(filters.value)
  } finally {
    isLoading.value = false
  }
}
</script>

<template>
  <DynamicFilters :config="config" v-model:filters="filters" @apply="handleApply" />
  <div v-if="isLoading">Cargando...</div>
</template>
```

### 2. Usa applyOnClear Estratégicamente

```typescript
// Para dashboards: Mostrar todo al limpiar
{
  applyMode: 'manual',
  applyOnClear: true  // Ver todos los datos sin filtros
}

// Para formularios: No aplicar al limpiar
{
  applyMode: 'manual',
  applyOnClear: false  // Usuario debe hacer clic en Aplicar
}
```

### 3. Ajusta debounceTime según el Tipo de Búsqueda

```typescript
// Búsqueda en caché local
{ debounceTime: 200 }

// Búsqueda en API rápida
{ debounceTime: 300 }

// Búsqueda en API lenta o base de datos
{ debounceTime: 500 }

// Búsqueda con procesamiento pesado
{ debounceTime: 800 }
```

### 4. Oculta Botones en Móvil para Ahorrar Espacio

```typescript
import { useMediaQuery } from '@vueuse/core'

const isMobile = useMediaQuery('(max-width: 640px)')

const config = computed<DynamicFiltersConfig>(() => ({
  applyMode: 'auto',
  debounceTime: 500,
  showClearButton: !isMobile.value,  // Ocultar en móvil
  // ...
}))
```

---

## 🐛 Troubleshooting

### Problema: Demasiadas peticiones al servidor

**Solución**: Aumenta `debounceTime`

```typescript
{
  applyMode: 'auto',
  debounceTime: 500  // o más
}
```

### Problema: La búsqueda se siente lenta

**Solución**: Reduce `debounceTime` o usa modo manual

```typescript
{
  applyMode: 'auto',
  debounceTime: 200  // más rápido
}
```

### Problema: Al limpiar no se actualiza la vista

**Solución**: Asegúrate que `applyOnClear` esté en `true`

```typescript
{
  applyMode: 'manual',
  applyOnClear: true  // Aplicar al limpiar
}
```

### Problema: No se muestran los botones

**Solución**: Verifica la configuración

```typescript
{
  showApplyButton: true,
  showClearButton: true
}
```

---

## 📊 Comparación de Configuraciones

| Configuración | Peticiones/Búsqueda | UX | Carga Servidor | Ideal Para |
|---------------|---------------------|-----|----------------|------------|
| `auto` + `debounce: 0` | Múltiples | Instantánea | Alta | Datos en caché |
| `auto` + `debounce: 500` | 1 | Suave | Baja | Búsqueda texto |
| `manual` | 1 | Controlada | Baja | Filtros complejos |
| `auto` + sin botones | 1 | Minimalista | Baja | UI simple |

---

## 🎓 Resumen Ejecutivo

**Usa esto para la mayoría de casos**:
```typescript
{
  applyMode: 'auto',
  debounceTime: 500,
  showApplyButton: false,
  showClearButton: true,
  applyOnClear: true
}
```

**Personaliza según tu caso específico consultando esta guía**.
