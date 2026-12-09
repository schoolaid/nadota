# nadota/ui

Las piezas de UI que usan nadota y resources. **Es el único punto de entrada**: el resto de
nadota/resources importa de `@/modules/nadota/ui/<pieza>`, nunca de `ui/components/` directo ni de
ninguna app (lo vigilan `__tests__/boundary.spec.ts` y la regla `nadota/boundary` de ESLint).

Cada `<pieza>.ts` reexporta la copia propia del paquete en `components/<pieza>/` (shadcn-vue copiado
del panel de MarketAid el 2026-12-09, con `SelectAsync` y `RichTextEditor`). Los colores salen de los
tokens de tema de la app anfitriona (lista en el README del paquete).
