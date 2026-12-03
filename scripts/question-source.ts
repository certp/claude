import { fileURLToPath } from 'node:url';

import { runNative } from './native-ci-client.ts';

export const SYNTHETIC_MARKER = '.synthetic-bank';

export const SOURCE_FILE = 'question-source.txt';

export const BUILD_DIGEST = 'question-build.sha256';

export const PROJECT_ROOT = fileURLToPath(new URL('../', import.meta.url));

export function assertSyntheticAggregates(root = PROJECT_ROOT, required = false) {
  runNative('assert-aggregates', root, required ? 'required' : 'optional');
}

export function questionSource(root = PROJECT_ROOT, mode = process.env.QUESTION_BANK_SOURCE) {
  const source = mode ?? 'real';
  if (source !== 'real' && source !== 'synthetic') {
    throw new Error('Unknown question bank source');
  }
  runNative('assert-source', root, source);

  return source;
}

export function sealQuestionBuild(directory: string, source: 'real' | 'synthetic') {
  runNative('seal-build', directory, source);
}

export function assertQuestionBuild(directory: string, source: 'real' | 'synthetic') {
  runNative('assert-deployable', directory, source);
}

export function assertDeployable(directory: string) {
  assertQuestionBuild(directory, 'real');
}
