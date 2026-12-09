# nadota/ui

Las piezas de UI que usan nadota y resources. **Es el único punto de cambio**: el resto de
nadota/resources importa de `@/modules/nadota/ui/<pieza>`, nunca de `shared/components/ui` ni de
`@components` (lo vigilan `__tests__/boundary.spec.ts` y la regla `nadota/boundary` de ESLint).

Hoy cada archivo reexporta el componente shadcn-vue de la app (`src/modules/shared/components/ui`).
Cuando nadota salga a paquete, este directorio se llena con copias propias (el paquete trae sus
componentes) y una app puede apuntarlo a los suyos para reemplazarlos.

La app anfitriona tiene que definir los tokens de tema que usan las clases (ver
`docs/modules/nadota/README.md`).
