import { expect, test } from '@playwright/test';

import { richTextRuns } from '../../src/catalog/question-surface.worker';
import { formatQuestionStem, resolveChoiceReferences } from '../../src/ui/question-card';
import { referenceRichTextRuns } from '../fixtures/reference-rich-text.ts';
import { readRecords } from '../source-bank';
import '../fixtures/init-surface-parser.ts';

for (const cert of ['ccaf', 'ccao', 'ccdf', 'ccap']) {
  test(
    cert + ' protected renderer preserves the source HTML text against native DOM parsing',
    async ({ page }) => {
      const questions = readRecords(cert);
      const sections: { html: string; rendered: string }[] = [];

      function add(html: string) {
        const runs = richTextRuns(html);
        if (JSON.stringify(runs) !== JSON.stringify(referenceRichTextRuns(html)))
          throw new Error('WASM rich-text parity mismatch');
        sections.push({
          html,
          rendered: runs
            .filter((run) => !run.decoration)
            .map((run) => run.text)
            .join(''),
        });
      }

      for (const q of questions) {
        for (const locale of Object.keys(q.questions)) {
          const rendition = q.questions[locale];
          add(formatQuestionStem(rendition.stem));
          for (const key of q.choiceIds) add(rendition.choices[key]);
          const explanation = q.explanations[locale]?.html;
          if (!explanation) continue;
          const resolved = resolveChoiceReferences(
            explanation,
            q.choiceIds.map((k) => ({ k })),
          );
          if (resolved === null) throw new Error('Invalid source choice markers');
          add(resolved);
        }
      }

      // Dedicated blank page; private source never enters the application or CI artifacts.
      await page.goto('about:blank');
      let mismatches = 0;
      for (let offset = 0; offset < sections.length; offset += 100) {
        mismatches += await page.evaluate(
          (batch) => {
            const parser = new DOMParser();

            const normalize = (value: string) => value.replace(/\s/gu, '').normalize('NFC');

            return batch.filter(({ html, rendered }) => {
              const native = parser.parseFromString(html, 'text/html').body.textContent ?? '';

              return normalize(native) !== normalize(rendered);
            }).length;
          },
          sections.slice(offset, offset + 100),
        );
      }
      console.log(
        'SURFACE parity ' + cert + ' sections=' + sections.length + ' mismatches=' + mismatches,
      );
      expect(mismatches).toBe(0);
    },
  );
}
