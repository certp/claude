import { defineConfig } from 'vite-plus';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const certifications = ['ccaf', 'ccao', 'ccdf'];
const paths = [
  '/',
  ...certifications.flatMap((cert) => ['learn', 'exam'].map((mode) => `/${cert}/${mode}/`)),
];
const base = process.env.APP_BASE || '/';

export default defineConfig({
  base,
  test: {
    include: ['tests/**/*.test.mjs'],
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
    rules: { 'react/rules-of-hooks': 'error' },
  },
  fmt: {
    singleQuote: true,
    semi: true,
    trailingComma: 'all',
    printWidth: 100,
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
