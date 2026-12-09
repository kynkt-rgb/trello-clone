import js from '@eslint/js'
import prettier from 'eslint-config-prettier'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      // 型の情報を使うルール（await し忘れた Promise など）も入れる
      tseslint.configs.recommendedTypeChecked,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
      // 見た目（インデントなど）のルールは Prettier に任せるので、ESLint 側では切る
      prettier,
    ],
    languageOptions: {
      ecmaVersion: 2023,
      globals: globals.browser,
      parserOptions: {
        // tsconfig.app.json・tsconfig.node.json の型の情報を ESLint に渡す
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    // テストでは、fetch の代わりの関数を async で書く（await がなくても Promise を返すため）
    files: ['**/*.test.{ts,tsx}'],
    rules: {
      '@typescript-eslint/require-await': 'off',
    },
  },
])
