import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['dist', 'dist-server'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { files: ['api/**/*.js', 'netlify/**/*.mjs', 'scripts/**/*.mjs', 'server/**/*.js'], languageOptions: { globals: globals.node } },
  { plugins: { 'react-hooks': reactHooks }, rules: reactHooks.configs.recommended.rules },
)
