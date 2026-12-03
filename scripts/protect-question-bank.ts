import { readFileSync } from 'node:fs';

import type { Plugin } from 'vite';

import { QUESTION_COUNTS } from '../src/catalog/question-counts.ts';
import type { CertId } from '../src/catalog/types.ts';
import { readBuildQuestions } from './build-questions.ts';

export { protectQuestionBank } from './private/protection';

const prefix = 'virtual:question-bank/';
const loaders = 'virtual:question-bank-loaders';

export function protectedQuestionBankPlugin(): Plugin {
  let production = false;

  return {
    name: 'protected-question-bank',
    configResolved(config) {
      production = config.command === 'build';
    },
    resolveId(id) {
      if (id === loaders) return '\0' + loaders;
      if (id.startsWith(prefix)) return '\0' + id.slice(prefix.length) + '.js';
    },
    load(id) {
      if (id === '\0' + loaders)
        return (
          'export default {' +
          Object.keys(QUESTION_COUNTS)
            .map(
              (cert) =>
                JSON.stringify(cert) + ': () => import(' + JSON.stringify(prefix + cert) + ')',
            )
            .join(',') +
          '}'
        );
      const cert = /^\0([a-z]+)\.js$/.exec(id)?.[1] as CertId | undefined;
      if (!cert || !Object.hasOwn(QUESTION_COUNTS, cert)) return;
      const data = production
        ? readFileSync(new URL('../data/compiled/' + cert + '.json', import.meta.url), 'utf8')
        : JSON.stringify({ qs: [...readBuildQuestions(cert)] });

      return 'export default ' + data;
    },
  };
}
