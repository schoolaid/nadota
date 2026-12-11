# Hooks de Nadota

Custom hooks especializados para funcionalidades específicas de Nadota.

## Diferencia con Composables

| Característica | Composables | Hooks |
|----------------|-------------|-------|
| Propósito | Wrappers TanStack Query genéricos | Lógica especializada de Nadota |
| Conocimiento de API | ✅ | Mínimo |
| Conocimiento de UI | ❌ | Mínimo |
| Reutilizable fuera de Nadota | ✅ 100% | ⚠️ 50% |

## Hooks Disponibles

### useFieldLoader
Carga dinámica de componentes de campo.

```ts
export function useFieldLoader(mode: 'display' | 'input' = 'display')
```

**Uso:**
```ts
const { loadField, hasField } = useFieldLoader('display')
const TextField = loadField('Text') // Carga TextField.vue
```

### useFormValidation
Validación centralizada de formularios.

```ts
export function useFormValidation(schema: ZodSchema)
```

### useResourceConfig
Parser de configuración de recursos del backend.

```ts
export function useResourceConfig(backendConfig: any)
```

**Transforma:**
```js
// Backend config
{
  attributes: [
    { name: 'name', type: 'text', label: 'Name' }
  ]
}

// A Nadota config
{
  fields: [
    { type: 'Text', label: 'Name', value: 'John' }
  ]
}
```
