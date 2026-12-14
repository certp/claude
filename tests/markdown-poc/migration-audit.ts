import { fileURLToPath } from 'node:url';

import { CERTIFICATES, readQuestions } from '../../questions/scripts/assemble-banks.mjs';
import type { QuestionRecord } from '../../src/catalog/protected-question-bank.ts';
import {
  migrateHtml,
  migrationFeatures,
  unsupportedFeatures,
  type BlockReason,
} from './migrate-html.ts';

const root = fileURLToPath(new URL('../../questions/data/', import.meta.url));

for (const cert of CERTIFICATES) {
  let records = 0;
  let ready = 0;
  let fields = 0;
  let accepted = 0;
  const blocked: Record<BlockReason, number> = {
    unsupported: 0,
    roundtrip: 0,
    text: 0,
    references: 0,
  };

  const features = { layout: 0, attributes: 0, table: 0, list: 0, code: 0, link: 0, other: 0 };
  const differences = { structure: 0, attributes: 0, whitespace: 0, wording: 0 };
  const whitespace = { edge: 0, interior: 0, unicode: 0, code: 0 };
  const details = { nbsp: 0, comment: 0, rule: 0, otherTag: 0, className: 0, otherAttribute: 0 };

  for (const record of readQuestions(root, cert) as Iterable<QuestionRecord>) {
    records++;
    const candidates = [
      ...Object.values(record.questions).flatMap(({ stem, choices }) => [
        { html: stem, stem: true },
        ...Object.values(choices).map((html) => ({ html })),
      ]),
      ...Object.values(record.explanations).flatMap(({ html }) =>
        html === undefined ? [] : [{ html, choiceIds: record.choiceIds }],
      ),
    ];
    let complete = true;
    for (const field of candidates) {
      fields++;
      if (typeof field.html !== 'string') throw new Error('Unexpected source format');
      const result = migrateHtml(
        field.html,
        'choiceIds' in field ? field.choiceIds : undefined,
        'stem' in field,
      );
      if (result.accepted) accepted++;
      else {
        complete = false;
        blocked[result.reason]++;
        if (result.difference) differences[result.difference]++;
        if (result.whitespaceLocation) whitespace[result.whitespaceLocation]++;
        for (const feature of migrationFeatures(field.html)) features[feature]++;
        for (const feature of unsupportedFeatures(field.html)) details[feature]++;
      }
    }
    if (complete) ready++;
  }
  if (accepted + Object.values(blocked).reduce((sum, count) => sum + count, 0) !== fields)
    throw new Error('Invalid migration accounting');
  console.log(
    'MARKDOWN_AUDIT ' +
      cert +
      ' records=' +
      records +
      ' ready=' +
      ready +
      ' fields=' +
      fields +
      ' accepted=' +
      accepted +
      Object.entries(blocked)
        .map(([reason, count]) => ' ' + reason + '=' + count)
        .join(''),
  );
  console.log(
    'MARKDOWN_BLOCKED_FEATURES ' +
      cert +
      Object.entries(features)
        .map(([feature, count]) => ' ' + feature + '=' + count)
        .join(''),
  );
  console.log(
    'MARKDOWN_ROUNDTRIP ' +
      cert +
      Object.entries(differences)
        .map(([kind, count]) => ' ' + kind + '=' + count)
        .join(''),
  );
  console.log(
    'MARKDOWN_BLOCKED_DETAIL ' +
      cert +
      Object.entries(details)
        .map(([kind, count]) => ' ' + kind + '=' + count)
        .join(''),
  );
  console.log(
    'MARKDOWN_WHITESPACE ' +
      cert +
      Object.entries(whitespace)
        .map(([kind, count]) => ' ' + kind + '=' + count)
        .join(''),
  );
}
