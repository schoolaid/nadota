import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import pluginVue from 'eslint-plugin-vue'

/**
 * La frontera del paquete (`nadota/boundary`): nadota y resources no importan ninguna app. Lo que
 * necesitan entra por `createNadota(config)`; la UI son las copias propias de `nadota/ui/components`.
 * El único `@/` permitido es el del propio paquete (`@/modules/nadota`, `@/modules/resources`).
 * También lo vigila `src/nadota/__tests__/boundary.spec.ts`.
 *
 * Solo corre esta regla: el resto del lint (estilo, `no-explicit-any`…) es el de la app anfitriona.
 */
const APP_IMPORT = 'nadota no importa la app: lo que necesita entra por createNadota(config). Ver README.md («La frontera»)'

export default defineConfigWithVueTs(
  {
    name: 'nadota/files',
    files: ['src/**/*.{ts,vue}'],
    // El código trae `eslint-disable` de reglas de la app que aquí no corren.
    linterOptions: { reportUnusedDisableDirectives: 'off' },
  },
  ...pluginVue.configs['flat/base'],
  vueTsConfigs.base,
  {
    name: 'nadota/boundary',
    files: ['src/**/*.{ts,vue}'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [
          {
            regex: '^(@/(?!modules/(nadota|resources)(/|$))|@components(/|$)|~/)',
            message: APP_IMPORT,
          },
        ],
      }],
      'no-restricted-syntax': ['error', {
        selector: "CallExpression[callee.object.type='MetaProperty'][callee.property.name='glob'] Literal[value=/^!?(\\/src\\/|@\\/)/]",
        message: 'Los globs que buscan piezas en la app viven en la app (createNadota({ components })).',
      }],
    },
  },
)
