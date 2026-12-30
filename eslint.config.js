import tseslint from 'typescript-eslint'
import hooks from 'eslint-plugin-react-hooks'
import globals from 'globals'

export default tseslint.config(
  { ignores: ['dist', '.cloudflare', 'node_modules', '.wrangler', 'diseno', 'supabase', 'playwright-report', 'test-results'] },
  ...tseslint.configs.recommended,
  { files: ['src/app/**/*.{ts,tsx}'], plugins: { 'react-hooks': hooks }, rules: hooks.configs.recommended.rules, languageOptions: { globals: globals.browser } },
  { rules: { '@typescript-eslint/no-explicit-any': 'error', 'no-console': ['error', { allow: ['error'] }] } },
  { files: ['scripts/**', 'plantilla-copias/**', 'tests/**'], rules: { 'no-console': 'off' } },
)
