import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import next from 'eslint-config-next';
import prettier from 'eslint-plugin-prettier';

export default tseslint.config(
  // глобальные игноры
  {
    ignores: ['**/node_modules/**', '.next/**', 'out/**', 'build/**', 'dist/**', '**/*.md'],
  },
  js.configs.recommended, // базовые JS-правила
  ...tseslint.configs.recommended, // TS-правила
  ...next, // набор от Next.js
  {
    files: ['**/*.{js,jsx,ts,tsx}'],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
      },
      globals: { ...globals.browser },
    },
    plugins: { prettier },
    rules: {
      'prettier/prettier': 'warn', // включить Prettier как правило
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  }
);
