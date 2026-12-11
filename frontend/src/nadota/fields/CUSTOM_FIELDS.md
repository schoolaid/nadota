# Custom Fields

Documentacion para crear campos personalizados en nadota.

## Tabla de Contenidos

- [Configuracion desde el API](#configuracion-desde-el-api)
- [Props que recibe el componente](#props-que-recibe-el-componente)
- [Opcion position: below](#opcion-position-below)
- [Ejemplos](#ejemplos)
- [Flujo de Carga](#flujo-de-carga)
- [Ubicaciones de componentes soportadas](#ubicaciones-de-componentes-soportadas)
- [Debugging](#debugging)

---

## Configuracion desde el API

Para que un campo use un componente personalizado, el API debe enviar:

```json
{
  "key": "field_key",
  "type": "custom-type",
  "component": "ComponentName",
  "props": {
    "isCustomField": true,
    "componentPath": "@/components/fields/MyField.vue",
    "position": "default",
    "customProp1": "value1",
    "customProp2": 123
  },
  "value": { ... }
}
```

### Campos en `props`

| Prop | Tipo | Descripcion |
|------|------|-------------|
| `isCustomField` | `boolean` | Enciende el camino 1 de resolucion (ver abajo). **No es el unico**: un `type: "customComponent"` alcanza. |
| `componentPath` | `string` | **Requerido**. Ruta del componente Vue |
| `position` | `'default' \| 'below'` | Opcional. Donde renderizar el componente |

### Los tres caminos hacia `FieldType.CUSTOM_COMPONENT`

`resourceToShowConfig.getFieldType()` (`src/modules/resources/adapters/`) los evalua en orden, y
basta con uno:

1. `props.isCustomField === true`.
2. `component` presente en `COMPONENT_TO_TYPE` — `FieldExists` y lo que la app declare en
   `createNadota({ showFields })` en `src/plugins/nadota.ts` (hoy `FieldCustomRegistrationRequestData`).
3. **`type: "customComponent"`**, via `TYPE_ALIASES` (y tambien via `VALID_FIELD_TYPES`, porque el
   valor del enum es literalmente esa cadena).

**El camino 3 es el que usan casi todos los paneles del repo.** `RoleDetail`, `AuthUserDetail`,
`ContractDetail`, `EventDetail`, `PriceListDetail`, `PurchaseOrderDetail` y `RequisitionDetail` se
declaran del lado del backend **sin** encender `isCustomField`, y funcionan. Por eso
`FieldCustomComponent` tiene una segunda prioridad que resuelve por `componentPath` a secas: no es
codigo muerto, es la rama que sostiene a esos siete.

Corolario para el camino 2: en estos fields el `component` **no es un nombre** sino la ruta
duplicada del componente, asi que un mapa de nombres nunca los va a agarrar.

> Esta tabla decia que `isCustomField` era **requerido**. Era falso, y en septiembre de 2026 llevo
> a concluir por error que esos siete paneles estaban rotos. Verificado contra el payload real del
> endpoint antes de reescribirla.

### Formatos de `componentPath` soportados

```
"@/components/fields/MyField.vue"           -> /src/components/fields/MyField.vue
"/src/modules/mymodule/fields/MyField.vue"  -> /src/modules/mymodule/fields/MyField.vue
"components/fields/MyField.vue"             -> /src/components/fields/MyField.vue
```

---

## Props que recibe el componente

### Modo Show (detalle)

El componente recibe estos props cuando se renderiza en la vista de detalle:

```typescript
interface ShowModeProps {
  /**
   * Recurso completo (el item que se esta mostrando)
   */
  item: Record<string, unknown>

  /**
   * Alias de item (para compatibilidad)
   */
  resource: Record<string, unknown>

  /**
   * Valor del campo (field.value del API)
   */
  value: unknown

  /**
   * Configuracion completa del campo
   */
  field: {
    id: string
    key: string
    label: string
    type: string
    value: unknown
    component?: string
    componentProps?: Record<string, unknown>
    span?: number | 'full'
    helpText?: string
    visibility?: {
      index?: boolean
      show?: boolean
      form?: boolean
      create?: boolean
      edit?: boolean
    }
    relation?: {
      resource: string
      keyAttribute: string
      labelAttribute: string
    }
    paginatedRelation?: PaginatedRelationConfig
    options?: Array<{ value: unknown; label: string }>
    optionsUrl?: string
    dependencies?: FieldDependencies
  }

  /**
   * Props adicionales del API (todo lo que esta en props excepto isCustomField y componentPath)
   * Ejemplo: downloadable, previewSize, relationName, etc.
   */
  [key: string]: unknown
}
```

#### Props adicionales cuando se renderiza dentro de ShowField

Cuando el componente se renderiza a traves de `ShowField.vue`, tambien recibe:

```typescript
interface ShowFieldAdditionalProps {
  /**
   * ID del recurso padre (ej: el ID del registro que se esta viendo)
   */
  parentId?: string | number

  /**
   * Nombre del recurso padre (ej: 'users', 'students')
   */
  parentResource?: string

  /**
   * Callback para refrescar los datos del padre
   * Util despues de realizar acciones que modifican datos
   */
  onRefresh?: () => void
}
```

### Modo Form (formulario)

El componente recibe estos props cuando se renderiza en un formulario:

```typescript
interface FormModeProps {
  /**
   * Valor actual del campo (v-model)
   */
  modelValue: unknown

  /**
   * Configuracion completa del campo
   */
  field: {
    id: string
    key: string
    label: string
    type: string
    value: unknown
    componentProps: Record<string, unknown>
    required?: boolean
    disabled?: boolean
    // ... otros campos de configuracion
  }

  /**
   * Estado disabled del campo
   */
  disabled: boolean

  /**
   * Placeholder del campo
   */
  placeholder?: string

  /**
   * Props adicionales del API
   */
  [key: string]: unknown
}

// Eventos que debe emitir
interface FormModeEmits {
  'update:modelValue': [value: unknown]
  'blur': []
  'focus': []
}
```

### Modo Index (tabla)

El componente recibe estos props cuando se renderiza en una tabla:

```typescript
interface IndexModeProps {
  /**
   * Fila completa de la tabla
   */
  item: Record<string, unknown>

  /**
   * Valor del campo para esta fila
   */
  value: unknown

  /**
   * Configuracion del campo
   */
  field: FieldConfig
}
```

---

## Opcion position: below

Cuando `position: 'below'` esta configurado, el componente se renderiza **fuera del card principal** de detalle, similar a como se renderizan las relaciones paginadas.

### Comportamiento

| Position | Ubicacion | Contenedor |
|----------|-----------|------------|
| `'default'` (o sin especificar) | Dentro del Card de detalle | Con label, borde y padding |
| `'below'` | Debajo del Card principal | Sin contenedor, ancho completo |

### Configuracion del API

```json
{
  "key": "custom_section",
  "props": {
    "isCustomField": true,
    "componentPath": "@/modules/mymodule/components/MySection.vue",
    "position": "below"
  }
}
```

### Cuando usar position: below

- Componentes que necesitan ancho completo
- Secciones con su propio Card interno
- Tablas o listas extensas
- Componentes con funcionalidad interactiva compleja

### Ejemplo de componente con position: below

```vue
<!-- /src/modules/reports/components/ReportSection.vue -->
<script setup lang="ts">
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

interface Props {
  item?: Record<string, unknown>
  value?: unknown
  field?: Record<string, unknown>
  // Props personalizados
  title?: string
}

const props = withDefaults(defineProps<Props>(), {
  title: 'Reportes'
})
</script>

<template>
  <Card class="rounded-md border-border/40">
    <CardHeader>
      <CardTitle>{{ title }}</CardTitle>
    </CardHeader>
    <CardContent>
      <!-- Contenido personalizado -->
    </CardContent>
  </Card>
</template>
```

---

## Ejemplos

### Ejemplo 1: Campo de solo lectura (Show mode)

```vue
<!-- /src/modules/mymodule/fields/QrCodeField.vue -->
<script setup lang="ts">
interface Props {
  item?: Record<string, unknown>
  value?: {
    qr_base64?: string
    download_url?: string
  }
  field?: Record<string, unknown>
  // Props adicionales del API
  downloadable?: boolean
  previewSize?: number
}

const props = withDefaults(defineProps<Props>(), {
  downloadable: true,
  previewSize: 200
})
</script>

<template>
  <div v-if="value?.qr_base64">
    <img
      :src="`data:image/png;base64,${value.qr_base64}`"
      :width="previewSize"
      :height="previewSize"
      alt="QR Code"
    />
    <a v-if="downloadable && value.download_url" :href="value.download_url">
      Descargar
    </a>
  </div>
</template>
```

### Ejemplo 2: Campo editable (Form mode)

```vue
<!-- /src/components/fields/ColorPickerField.vue -->
<script setup lang="ts">
import { useVModel } from '@vueuse/core'

interface Props {
  modelValue?: string
  field?: Record<string, unknown>
  disabled?: boolean
  placeholder?: string
  // Props adicionales
  showAlpha?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  showAlpha: false
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  blur: []
  focus: []
}>()

const value = useVModel(props, 'modelValue', emit)
</script>

<template>
  <input
    v-model="value"
    type="color"
    :disabled="disabled"
    @blur="emit('blur')"
    @focus="emit('focus')"
  />
</template>
```

### Ejemplo 3: Campo con acciones que refrescan datos

```vue
<!-- /src/modules/students/components/StudentActions.vue -->
<script setup lang="ts">
import { Button } from '@/components/ui/button'
import { useSonner } from '@/modules/shared/composables/useSonner'

interface Props {
  item?: Record<string, unknown>
  value?: unknown
  field?: Record<string, unknown>
  parentId?: string | number
  parentResource?: string
  onRefresh?: () => void
}

const props = defineProps<Props>()
const toast = useSonner()

async function handleAction() {
  try {
    // Realizar accion...
    toast.success('Accion completada')

    // Refrescar datos del padre
    props.onRefresh?.()
  } catch (error) {
    toast.error('Error al realizar accion')
  }
}
</script>

<template>
  <Button @click="handleAction">
    Ejecutar Accion
  </Button>
</template>
```

### Ejemplo 4: Campo con relacion

```vue
<!-- /src/components/fields/InternalsForm.vue -->
<script setup lang="ts">
interface Props {
  modelValue?: unknown[]
  field?: Record<string, unknown>
  disabled?: boolean
  // Props del API
  relationName?: string
}

const props = defineProps<Props>()

const emit = defineEmits<{
  'update:modelValue': [value: unknown[]]
}>()
</script>

<template>
  <div>
    <h4>{{ relationName }}</h4>
    <!-- Implementacion del formulario de relacion -->
  </div>
</template>
```

---

## Flujo de Carga

```
API Response
    |
    v
resourceToShowConfig.ts
    |
    | (detecta isCustomField, component o type: "customComponent")
    | (convierte a FieldType.CUSTOM_COMPONENT)
    v
ShowView.vue
    |
    |---> position: 'default' ---> ShowField.vue ---> FieldCustomComponent.vue
    |                                                        |
    |---> position: 'below' -------------------------------->|
                                                             |
                                                             v
                                                    loadField() busca ruta
                                                             |
                                                             v
                                                    resolveCustomComponent carga
                                                             |
                                                             v
                                                    <component :is="...">
```

### Archivos clave

| Archivo | Responsabilidad |
|---------|-----------------|
| `resourceToShowConfig.ts` | `getFieldType()`: asigna `FieldType.CUSTOM_COMPONENT` por cualquiera de los tres caminos |
| `ShowView.vue` | Separa campos normales de `position: 'below'` |
| `ShowField.vue` | Wrapper con label, borde y props adicionales |
| `useFieldLoader.ts` | Carga dinamica de componentes por tipo |
| `FieldCustomComponent.vue` | Resuelve `componentPath` y renderiza el componente |

---

## Ubicaciones de componentes soportadas

El componente se busca en el mapa de piezas custom que pasa la app (`createNadota({ components })`,
armado en `src/plugins/nadota.components.ts`) con `resolveCustomComponent` de `nadota/registry`. Un
field mira estas ubicaciones (nunca dentro de `nadota/` ni de `resources/`):

```
/src/modules/**/views/**/*.vue
/src/modules/**/components/**/*.vue
/src/modules/**/fields/**/*.vue
/src/components/**/*.vue
```

**Importante**: El componente debe estar en una de estas ubicaciones para ser encontrado.

---

## Debugging

Si el componente no carga, verifica:

1. El campo resuelve a `CUSTOM_COMPONENT` por alguno de los tres caminos de arriba (lo mas comun:
   `type: "customComponent"`, o `isCustomField: true` en `props`)
2. **`componentPath`** apunta a una ubicacion valida
3. El archivo `.vue` existe en la ruta especificada
4. La ruta esta dentro de las ubicaciones de arriba (el mapa de `src/plugins/nadota.components.ts`)

### Errores comunes en consola

```
[FieldCustomComponent] Component not found: /src/...
```
El archivo no existe o esta fuera de las rutas soportadas.

```
[FieldCustomComponent] Failed to load component: ...
```
Error al importar el componente (revisar sintaxis del .vue).

### Tips de debugging

1. Verifica la ruta normalizada en Network > Preview del API response
2. Usa Vue DevTools para inspeccionar los props recibidos
3. Agrega `console.log(props)` temporalmente en el componente

---

## Interfaces TypeScript

### ShowFieldConfig completo

```typescript
interface ShowFieldConfig {
  id: string
  key: string
  label: string
  type: FieldType
  value?: unknown
  helpText?: string
  component?: string
  visibility?: {
    index?: boolean
    show?: boolean
    form?: boolean
    create?: boolean
    edit?: boolean
  }
  sortable?: boolean
  searchable?: boolean
  filterable?: boolean
  optionsUrl?: string
  options?: Array<{ value: unknown; label: string }>
  relation?: {
    resource: string
    keyAttribute: string
    labelAttribute: string
    createContext?: AnyCreateContext
    canCreate?: boolean
    attachment?: AttachmentConfig
    urls?: RelationUrls
  }
  file?: {
    showPreview?: boolean
    previewSize?: 'sm' | 'md' | 'lg'
  }
  span?: number | 'full'
  componentProps?: Record<string, unknown>
  paginatedRelation?: PaginatedRelationConfig
  dependencies?: FieldDependencies
}
```

### BaseFieldProps (usado internamente)

```typescript
interface BaseFieldProps {
  field: ShowFieldConfig
  item: Record<string, unknown>
  parentId?: string | number
  parentResource?: string
  onRefresh?: () => void
}
```
