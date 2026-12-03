import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import type { Plugin } from 'vite';

import { CERTS } from '../src/catalog/certificates';
import { readBuildQuestions } from './build-questions.ts';

const moduleId = 'virtual:question-ids';
const resolvedId = '\0' + moduleId;
const banks = CERTS.map(({ id }) => ({
  id,
  path: fileURLToPath(new URL('../questions/data/' + id + '/index.json', import.meta.url)),
}));

export function questionIdsPlugin(): Plugin {
  return {
    name: 'question-ids',
    resolveId(id) {
      if (id === moduleId) return resolvedId;
    },
    load(id) {
      if (id !== resolvedId) return;
      const questionIds = Object.fromEntries(
        banks.map((bank) => {
          if (bank.id === 'synthetic')
            return [bank.id, [...readBuildQuestions(bank.id)].map(({ id }) => id)];
          this.addWatchFile(bank.path);
          const ids = JSON.parse(readFileSync(bank.path, 'utf8')) as string[];

          return [bank.id, ids];
        }),
      );

      return 'export default ' + JSON.stringify(questionIds);
    },
    handleHotUpdate({ file, server, modules }) {
      if (!banks.some((bank) => bank.path === file)) return;
      const module = server.moduleGraph.getModuleById(resolvedId);
      if (module) return [...modules, module];
    },
  };
}
