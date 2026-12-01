import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import type { Plugin } from 'vite';

import { readQuestions } from '../questions/scripts/assemble-banks.mjs';

export { protectQuestionBank } from './private/protection';

const prefix = 'virtual:question-bank/';
const source = fileURLToPath(new URL('../questions/data/', import.meta.url));

export function protectedQuestionBankPlugin(): Plugin {
  let production = false;

  return {
    name: 'protected-question-bank',
    configResolved(config) {
      production = config.command === 'build';
    },
    resolveId(id) {
      if (id.startsWith(prefix)) return '\0' + id.slice(prefix.length) + '.js';
    },
    load(id) {
      const cert = /^\0(ccaf|ccao|ccap|ccdf)\.js$/.exec(id)?.[1];
      if (!cert) return;
      const data = production
        ? readFileSync(new URL('../data/compiled/' + cert + '.json', import.meta.url), 'utf8')
        : JSON.stringify({ qs: [...readQuestions(source, cert)] });

      return 'export default ' + data;
    },
  };
}
