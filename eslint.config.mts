import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
// @ts-expect-error no types for eslint-config-next
import next from 'eslint-config-next';
import prettier from 'eslint-plugin-prettier';

export default tseslint.config(
  {
    ignores: ['**/node_modules/**', '.next/**', 'out/**', 'build/**', 'dist/**', '**/*.md'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...next,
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
      'prettier/prettier': 'off',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  }
);
