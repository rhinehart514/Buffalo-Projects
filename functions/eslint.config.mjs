import path from 'node:path';
import { fileURLToPath } from 'node:url';

import js from '@eslint/js';
import typescriptPlugin from '@typescript-eslint/eslint-plugin';
import typescriptParser from '@typescript-eslint/parser';
import importPlugin from 'eslint-plugin-import';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const tsRecommended = typescriptPlugin.configs.recommended ?? {};
const tsTypeChecked = typescriptPlugin.configs['recommended-type-checked'] ?? {};

export default [
  js.configs.recommended,
  {
    files: ['**/*.ts'],
    languageOptions: {
      parser: typescriptParser,
      sourceType: 'module',
      ecmaVersion: 'latest',
      parserOptions: {
        project: ['./tsconfig.json', './tsconfig.dev.json'],
        tsconfigRootDir: __dirname
      },
      globals: {
        console: 'readonly',
        process: 'readonly',
        __dirname: 'readonly',
        __filename: 'readonly',
        module: 'readonly',
        require: 'readonly',
        exports: 'readonly',
        URL: 'readonly',
        URLSearchParams: 'readonly',
        setTimeout: 'readonly',
        clearTimeout: 'readonly',
        setInterval: 'readonly',
        clearInterval: 'readonly'
      }
    },
    plugins: {
      '@typescript-eslint': typescriptPlugin,
      import: importPlugin
    },
    settings: {
      'import/resolver': {
        typescript: {
          project: ['./tsconfig.json', './tsconfig.dev.json']
        }
      }
    },
    rules: {
      ...(tsRecommended.rules ?? {}),
      ...(tsTypeChecked.rules ?? {}),
      quotes: ['error', 'double'],
      indent: ['error', 2, { SwitchCase: 1 }],
      '@typescript-eslint/indent': 'off',
      'import/no-unresolved': 'off'
    }
  },
  {
    ignores: ['lib/**', 'generated/**', 'src/genkit-sample.ts']
  }
];
