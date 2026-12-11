import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

/**
 * Las pruebas del paquete. El código usa las rutas de siempre (`@/modules/nadota/...`,
 * `@/modules/resources/...`): aquí apuntan a `src/`, igual que el alias de la app anfitriona.
 */
export default defineConfig({
  // Un módulo bajo test puede arrastrar un .vue por su cadena de imports.
  plugins: [vue()],
  test: {
    environment: 'node',
    include: ['src/**/*.spec.ts'],
  },
  resolve: {
    alias: {
      '@/modules/nadota': fileURLToPath(new URL('./src/nadota', import.meta.url)),
      '@/modules/resources': fileURLToPath(new URL('./src/resources', import.meta.url)),
    },
  },
})
