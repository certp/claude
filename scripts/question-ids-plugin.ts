import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import type { Plugin } from 'vite';

import { CERTS } from '../src/catalog/certificates';

const moduleId = 'virtual:question-ids';
const resolvedId = '\0' + moduleId;
const banks = CERTS.map(({ id }) => ({
  id,
  path: fileURLToPath(new URL('../data/' + id + '.json', import.meta.url)),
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
          this.addWatchFile(bank.path);
          const { qs } = JSON.parse(readFileSync(bank.path, 'utf8')) as {
            qs: { id: string }[];
          };

          return [bank.id, qs.map((question) => question.id)];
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
