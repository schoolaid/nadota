# Adapter de Filtros - Resources a DynamicFilters

Este adapter convierte los filtros de la API de Nadota al formato de DynamicFilters, permitiendo usar el sistema de filtros dinámicos con los recursos.

## 📋 Estructura

- `useResourceFiltersAdapter.ts` - Función principal de conversión
- `index.ts` - Exportaciones

## 🚀 Uso

### Opción 1: Composable Directo

```ts
import { useResourceIndexFilters } from '@/modules/resources/composables/index-view'

const { dynamicFiltersConfig, filters, isLoading } = useResourceIndexFilters({
  applyMode: 'auto',
  debounceTime: 500,
  showClearButton: true
})

// Usar en DynamicFilters
<DynamicFilters 
  :config="dynamicFiltersConfig" 
  v-model:filters="appliedFilters" 
  @apply="handleApply"
/>
```

### Opción 2: Función de Conversión Manual

```ts
import { convertResourceFiltersToDynamicFiltersConfig } from '@/modules/resources/adapters/filters'
import { useGetFiltersResource } from '@/modules/resources/composables/useGetFiltersResource'

const { filters } = useGetFiltersResource(resourceName)

const dynamicFiltersConfig = computed(() => {
  return convertResourceFiltersToDynamicFiltersConfig(filters.value, {
    applyMode: 'auto',
    debounceTime: 500
  })
})
```

## 🔄 Mapeo de Tipos

| Tipo API | Tipo DynamicFilters | Notas |
|----------|-------------------|-------|
| `text` | `text` | Búsqueda de texto |
| `select` | `select` | Select con opciones estáticas |
| `boolean` | `checkbox` o `select` | Depende de si tiene opciones |
| `date` | `date` o `dateRange` | Depende de `props.isRange` |
| `number` | `number` | Filtro numérico |
| `dynamicSelect` | `selectAsync` o `selectAsyncMultiple` | Depende de `props.multiple` |

## 🔗 Dependencias

El adapter maneja automáticamente:

- **Dependencias Hard (`dependsOn`)**: El filtro se resetea cuando cambia el padre
- **Dependencias Soft (`softDependsOn`)**: El filtro se re-filtra pero mantiene el valor si es válido
- **Filtros a Enviar (`filtersToSend`)**: Se envían automáticamente al endpoint

## 📝 Ejemplo Completo

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { DynamicFilters } from '@/modules/nadota/filters'
import { useResourceIndexFilters } from '@/modules/resources/composables/index-view'
import type { FiltersObject } from '@/modules/nadota/filters'

const appliedFilters = ref<FiltersObject>({})

const { dynamicFiltersConfig, isLoading } = useResourceIndexFilters({
  applyMode: 'auto',
  debounceTime: 500,
  showClearButton: true,
  defaultLocation: 'quick'
})

const handleApply = (filters: FiltersObject) => {
  console.log('Filtros aplicados:', filters)
  // Aquí puedes aplicar los filtros a tu query
}
</script>

<template>
  <div>
    <DynamicFilters
      v-if="!isLoading"
      :config="dynamicFiltersConfig"
      v-model:filters="appliedFilters"
      @apply="handleApply"
    />
  </div>
</template>
```

## ⚙️ Opciones de Configuración

```ts
interface AdapterOptions {
  baseUrl?: string              // URL base para endpoints relativos
  applyMode?: 'auto' | 'manual' // Modo de aplicación
  debounceTime?: number         // Tiempo de debounce (ms)
  showApplyButton?: boolean     // Mostrar botón aplicar
  showClearButton?: boolean     // Mostrar botón limpiar
  defaultLocation?: 'quick' | 'advanced' // Ubicación por defecto
}
```

## 🔍 Endpoints Dinámicos

Los filtros `dynamicSelect` requieren un endpoint para cargar opciones. El adapter:

1. Usa el `endpoint` de `props.endpoint`
2. Si es relativo, construye la URL completa
3. Maneja dependencias automáticamente
4. Soporta búsqueda si `props.searchable === true`

## 📚 Referencias

- [API de Filtros - Documentación](./API_FILTERS.md)
- [DynamicFilters - README](../../../nadota/filters/README.md)
- [Composables de Resources](../../composables/index-view/README.md)

