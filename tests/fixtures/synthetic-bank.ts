import { runNative } from '../../scripts/native-ci-client.ts';
import { PROJECT_ROOT } from '../../scripts/question-source.ts';

export { syntheticQuestion } from './synthetic-records.ts';

export function generateSyntheticBank(root = PROJECT_ROOT) {
  runNative('synthetic-generate', root);
}
