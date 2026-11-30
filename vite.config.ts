import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite-plus';

const certifications = ['ccaf', 'ccao', 'ccdf'];
const paths = [
  '/',
  ...certifications.flatMap((cert) => ['learn', 'exam'].map((mode) => `/${cert}/${mode}/`)),
];
const base = process.env.APP_BASE || '/';

export default defineConfig({
  base,
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    testTimeout: 30_000,
    restoreMocks: true,
    unstubGlobals: true,
  },
  lint: {
    plugins: ['oxc', 'typescript', 'unicorn', 'react'],
    ignorePatterns: [
      'src/routeTree.gen.ts',
      'dist/**',
      'test-results/**',
      'playwright-report/**',
      '.tanstack/**',
      '.vite/**',
    ],
    jsPlugins: [{ name: 'stylistic', specifier: '@stylistic/eslint-plugin' }],
    rules: {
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
      'data/**',
      'docs/**',
      'README.md',
      'package-lock.json',
      '.github/**',
      'src/routeTree.gen.ts',
      'dist/**',
      'test-results/**',
      'playwright-report/**',
      '.tanstack/**',
      '.vite/**',
    ],
  },
  plugins: [
    tailwindcss(),
    ...(process.env.VITEST
      ? []
      : [
          tanstackStart({
            prerender: {
              enabled: true,
              autoSubfolderIndex: true,
              crawlLinks: false,
              autoStaticPathsDiscovery: false,
              failOnError: true,
            },
            pages: paths.map((path) => ({ path, prerender: { enabled: true } })),
          }),
        ]),
    react(),
  ],
  build: { target: ['safari16.4', 'chrome111', 'firefox128'] },
});
