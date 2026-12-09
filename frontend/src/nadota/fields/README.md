# Campos de Nadota

Sistema de componentes de campo genéricos para mostrar y editar datos.

## Estructura

```
fields/
├── display/          # Campos read-only para mostrar datos
│   ├── TextField.vue
│   ├── DateField.vue
│   ├── BooleanField.vue
│   └── ...
│
├── input/            # Campos editables para formularios
│   ├── TextInput.vue
│   ├── DateInput.vue
│   └── ...
│
└── index.ts          # Sistema de auto-carga
```

## Naming Convention

- **Display**: `{Type}Field.vue` (ej: `TextField.vue`, `DateField.vue`)
- **Input**: `{Type}Input.vue` (ej: `TextInput.vue`, `DateInput.vue`)

## Props Estándar

Todos los campos deben aceptar estas props:

```ts
interface FieldProps {
  field: {
    label: string
    value: any
    props?: Record<string, any>
  }
}
```

## Auto-carga

Los campos se cargan automáticamente usando `useFieldLoader`:

```vue
<script setup>
import { useFieldLoader } from '@/modules/nadota/hooks'

const { loadField } = useFieldLoader('display')
</script>

<template>
  <component :is="loadField('Text')" :field="{ label: 'Name', value: 'John' }" />
</template>
```
