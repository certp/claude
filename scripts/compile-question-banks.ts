import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { packNames, type QuestionRecord } from '#/catalog/protected-question-bank.ts';
import type { CertId } from '#/catalog/types.ts';

import { readQuestions } from '../questions/scripts/assemble-banks.mjs';
import { compileMarkdownPreview, previewRecords } from './markdown-preview.ts';
import { deriveBuildMaterial } from './private/build-material.ts';
import { protectQuestionBank } from './private/protection.ts';

const source = fileURLToPath(new URL('../questions/data/', import.meta.url));
const manifests = fileURLToPath(new URL('../data/compiled/', import.meta.url));
const assets = fileURLToPath(new URL('../public/banks/', import.meta.url));

function compileQuestionBanks(masks: Record<CertId, string>) {
  rmSync(manifests, { recursive: true, force: true });
  rmSync(assets, { recursive: true, force: true });
  mkdirSync(manifests, { recursive: true });
  mkdirSync(assets, { recursive: true });
  compileMarkdownPreview();
  for (const cert of Object.keys(masks) as CertId[]) {
    const { bank, chunks } = protectQuestionBank(
      previewRecords(readQuestions(source, cert) as Iterable<QuestionRecord>, cert),
      cert,
      process.env.QUESTION_BANK_ORIGIN ?? '',
      masks[cert],
    );
    for (const [name, bytes] of chunks) writeFileSync(join(assets, name), bytes);
    const manifest = JSON.stringify(bank);
    writeFileSync(join(manifests, cert + '.json'), manifest);
    console.log(
      'BANK8 ' +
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

compileQuestionBanks(deriveBuildMaterial(process.env.QUESTION_BUILD_SEED ?? '').masks);
