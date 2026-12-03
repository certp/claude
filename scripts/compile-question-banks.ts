import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { packNames } from '../src/catalog/protected-question-bank.ts';
import type { CertId } from '../src/catalog/types';
import { readBuildQuestions } from './build-questions.ts';
import { protectQuestionBank } from './private/protection.ts';

const manifests = fileURLToPath(new URL('../data/compiled/', import.meta.url));
const assets = fileURLToPath(new URL('../public/banks/', import.meta.url));

export function compileQuestionBanks(masks: Record<CertId, string>) {
  rmSync(manifests, { recursive: true, force: true });
  rmSync(assets, { recursive: true, force: true });
  mkdirSync(manifests, { recursive: true });
  mkdirSync(assets, { recursive: true });
  for (const cert of Object.keys(masks) as CertId[]) {
    const { bank, chunks } = protectQuestionBank(
      readBuildQuestions(cert),
      cert,
      process.env.QUESTION_BANK_ORIGIN ?? '',
      masks[cert],
    );
    for (const [name, bytes] of chunks) writeFileSync(join(assets, name), bytes);
    const manifest = JSON.stringify(bank);
    writeFileSync(join(manifests, cert + '.json'), manifest);
    console.log(
      'BANK7 ' +
        cert +
        ' manifest=' +
        Buffer.byteLength(manifest) +
        ' ' +
        packNames(bank)
          .map((pack) => pack + '=' + bank.packs[pack].size)
          .join(' '),
    );
  }
}
