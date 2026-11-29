import { defineConfig } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const certifications = ['ccaf', 'ccao', 'ccdf']
const paths = ['/', ...certifications.flatMap(cert => ['learn', 'exam'].map(mode => `/${cert}/${mode}/`))]
const base = process.env.APP_BASE || '/'

export default defineConfig({
  base,
  plugins: [
    tailwindcss(),
    tanstackStart({
      prerender: { enabled: true, autoSubfolderIndex: true, crawlLinks: false, autoStaticPathsDiscovery: false, failOnError: true },
      pages: paths.map(path => ({ path, prerender: { enabled: true } })),
    }),
    react(),
  ],
  build: { target: ['safari16.4', 'chrome111', 'firefox128'] },
})
