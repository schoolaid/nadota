# Vistas de Nadota

Vistas completas y pre-construidas listas para usar en cualquier módulo.

## Filosofía

Las vistas son componentes de alto nivel que:
- ✅ Componen wrappers + layouts + fields
- ✅ Proporcionan experiencia completa out-of-the-box
- ✅ Son personalizables via props y slots
- ✅ Siguen patrones UI consistentes

## Vistas Disponibles

### ShowView.vue
Vista completa para mostrar un recurso individual.

**Props:**
- `id`: ID del recurso
- `repository`: Repository
- `fieldConfig?`: Configuración de campos personalizada
- `layout?`: 'default' | 'card' | 'sidebar'

**Slots:**
- `header`: Personalizar header
- `actions`: Botones de acción
- `footer`: Personalizar footer

**Ejemplo básico:**
```vue
<ShowView :id="route.params.id" :repository="ApiStudentRepository" />
```

**Ejemplo personalizado:**
```vue
<ShowView :id="studentId" :repository="ApiStudentRepository">
  <template #actions="{ data, refetch }">
    <Button @click="refetch">Refresh</Button>
    <Button @click="edit(data.id)">Edit</Button>
  </template>
</ShowView>
```

### IndexView.vue
Vista completa para listar recursos con tabla, filtros y paginación.

**Props:**
- `repository`: Repository
- `columns?`: Configuración de columnas
- `filters?`: Configuración de filtros

### CreateView.vue
Vista completa para crear un nuevo recurso.

### EditView.vue
Vista completa para editar un recurso existente.

## Cuándo usar cada nivel

**Composables**: Cuando necesitas máxima flexibilidad y control
```ts
const { data } = useShow(id, repository)
```

**Wrappers**: Cuando quieres gestión de estado pero UI personalizada
```vue
<ShowWrapper :id="id" :repository="repo">
  <template #default="{ data }">
    <!-- Tu UI completamente personalizada -->
  </template>
</ShowWrapper>
```

**Views**: Cuando quieres una solución rápida y estándar
```vue
<ShowView :id="id" :repository="repo" />
```
