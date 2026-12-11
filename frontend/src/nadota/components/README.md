# Componentes Nadota

Esta carpeta contiene los componentes UI para el sistema Nadota.

## Estructura

```
components/
├── ui/               # Componentes UI básicos (loaders, botones, etc.)
├── NadotaShow.vue    # Wrapper para mostrar un recurso
└── README.md         # Este archivo
```

## Reglas de Importación

### ✅ La UI entra por `nadota/ui`

nadota no importa la app (fase 1, ver `docs/modules/nadota/README.md`): los componentes de UI se
importan de `@/modules/nadota/ui/<pieza>`, el único lugar que reexporta la UI de la app.

**Ejemplo correcto:**
```typescript
import { Card, CardContent } from '@/modules/nadota/ui/card'
import { Button } from '@/modules/nadota/ui/button'
import { Badge } from '@/modules/nadota/ui/badge'
```

**Ejemplo incorrecto** (lo marcan `__tests__/boundary.spec.ts` y la regla `nadota/boundary` de ESLint):
```typescript
// ❌ No importar la UI de la app directo
import { Card } from '@components/ui/card'
import { Card } from '@/modules/shared/components/ui/card'
import { Card } from '../../shared/components/ui/card'
```

## Componentes Disponibles

### Wrappers
- **NadotaShow.vue** - Wrapper para mostrar un recurso individual con slots personalizables

### UI Components
- **LoaderShow.vue** - Loader de pantalla completa para estados de carga
- **RefreshButton.vue** - Botón de refresh con estado de carga

## Filosofía

Los componentes de Nadota están diseñados para ser:
- **Desacoplados**: No dependen de APIs específicas
- **Flexibles**: Usan slots para personalización completa
- **Type-safe**: TypeScript completo con genéricos
- **Declarativos**: Se usan directamente en templates
