import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite-plus';

import { markdownSvgPlugin } from './scripts/markdown-svg-plugin';
import { obfuscateQuestionWorker } from './scripts/obfuscate-question-worker';
import { deriveBuildMaterial } from './scripts/private/build-material';
import { protectedQuestionBankPlugin } from './scripts/protect-question-bank';
import { questionIdsPlugin } from './scripts/question-ids-plugin';
import { questionSource } from './scripts/question-source';

if (process.env.QUESTION_BANK_SOURCE === 'synthetic') questionSource();
const base = process.env.APP_BASE || '/';
const material = deriveBuildMaterial(process.env.QUESTION_BUILD_SEED ?? '0'.repeat(64));

export default defineConfig({
  base,
  define: {
    __SYNTHETIC_BANK__: JSON.stringify(process.env.QUESTION_BANK_SOURCE === 'synthetic'),
    ...(process.env.QUESTION_BANK_SOURCE === 'synthetic' ? { global: 'globalThis' } : {}),
    __QUESTION_WORKER_CODES__: JSON.stringify(material.codes),
    __QUESTION_BANK_MASKS__: JSON.stringify(material.masks),
  },
  server: {
    fs: {
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/questions/**'],
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    exclude: [
      '**/node_modules/**',
      '**/.git/**',
      ...(process.env.QUESTION_BANK_SOURCE === 'synthetic'
        ? ['tests/question-banks.test.ts', 'tests/ccap-bank.test.ts']
        : []),
    ],
    environment: 'node',
    testTimeout: 30_000,
    restoreMocks: true,
    unstubGlobals: true,
  },
  lint: {
    plugins: ['oxc', 'typescript', 'unicorn', 'react'],
    ignorePatterns: [
      'questions/**',
      'src/catalog/private/**',
      'scripts/private/**',
      'dist/**',
      'test-results/**',
      'playwright-report/**',
      '.vite/**',
    ],
    jsPlugins: [
      { name: 'stylistic', specifier: '@stylistic/eslint-plugin' },
      { name: 'certp', specifier: './.github/lint/no-delete.mjs' },
    ],
    rules: {
      'certp/no-delete-operator': 'error',
      'react/rules-of-hooks': 'error',
      'stylistic/padding-line-between-statements': [
        'error',
        { blankLine: 'always', prev: '*', next: ['function', 'export'] },
        { blankLine: 'always', prev: ['function', 'export'], next: '*' },
        {
          blankLine: 'always',
          prev: '*',
          next: {
            selector:
              'VariableDeclaration:has(VariableDeclarator > :matches(ArrowFunctionExpression, FunctionExpression))',
          },
        },
        {
          blankLine: 'always',
          prev: {
            selector:
              'VariableDeclaration:has(VariableDeclarator > :matches(ArrowFunctionExpression, FunctionExpression))',
          },
          next: '*',
        },
        { blankLine: 'always', prev: ['const', 'let', 'var'], next: 'return' },
      ],
    },
  },
  fmt: {
    printWidth: 100,
    tabWidth: 2,
    useTabs: false,
    semi: true,
    singleQuote: true,
    jsxSingleQuote: false,
    trailingComma: 'all',
    bracketSpacing: true,
    bracketSameLine: false,
    arrowParens: 'always',
    singleAttributePerLine: true,
    objectWrap: 'preserve',
    endOfLine: 'lf',
    sortImports: {
      order: 'asc',
      ignoreCase: true,
      newlinesBetween: true,
      sortSideEffects: false,
      groups: [
        'builtin',
        'external',
        ['internal', 'subpath'],
        ['parent', 'sibling', 'index'],
        'style',
        'unknown',
      ],
    },
    sortTailwindcss: {
      stylesheet: './styles/app.css',
      functions: ['cn', 'clsx', 'cva'],
    },
    sortPackageJson: false,
    ignorePatterns: [
      'questions/**',
      'data/**',
      'src/catalog/private/**',
      'scripts/private/**',
      'docs/**',
      'tools/ci/**',
      'tools/surface-parser/**',
      'README.md',
      'package-lock.json',
      '.github/**',
      'dist/**',
      'test-results/**',
      'playwright-report/**',
      '.vite/**',
    ],
  },
  plugins: [protectedQuestionBankPlugin(), questionIdsPlugin(), tailwindcss(), react()],
  worker: {
    format: 'es',
    plugins: () => [
      protectedQuestionBankPlugin(),
      markdownSvgPlugin(),
      obfuscateQuestionWorker(material.obfuscationSeed),
    ],
  },
  build: { target: ['safari16.4', 'chrome111', 'firefox128'], sourcemap: false },
});
