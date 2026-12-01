import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'public/tilesets'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.ts', 'scripts/**/*.mjs'],
    languageOptions: { globals: { Buffer: 'readonly', process: 'readonly', __dirname: 'readonly', __filename: 'readonly', globalThis: 'readonly', window: 'readonly', document: 'readonly', fetch: 'readonly', console: 'readonly', localStorage: 'readonly', navigator: 'readonly', HTMLElement: 'readonly', HTMLCanvasElement: 'readonly', Image: 'readonly', URL: 'readonly', Blob: 'readonly', CustomEvent: 'readonly', Event: 'readonly', KeyboardEvent: 'readonly', PointerEvent: 'readonly', requestAnimationFrame: 'readonly' } },
    rules: { '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }] }
  }
);
