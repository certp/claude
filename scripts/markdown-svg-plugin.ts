import { fileURLToPath } from 'node:url';

import type { Plugin } from 'vite';

const moduleId = 'virtual:markdown-svg-renderer';

export function markdownSvgPlugin(): Plugin {
  return {
    name: 'synthetic-markdown-svg-renderer',
    resolveId(id) {
      if (id !== moduleId) return;
      if (process.env.QUESTION_BANK_SOURCE !== 'synthetic') return '\0' + moduleId;

      return fileURLToPath(new URL('../tests/markdown-poc/svg-renderer.ts', import.meta.url));
    },
    load(id) {
      if (id === '\0' + moduleId)
        return 'export function renderSvgDiagram(){throw new Error("SVG preview unavailable")}';
    },
  };
}
