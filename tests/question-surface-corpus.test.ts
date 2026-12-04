import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { memoryMultilingualSource } from '../src/catalog/protected-question-bank';
import { loadSourceQuestionBank } from '../src/catalog/question-bank';
import { readQuestionView } from '../src/catalog/question-reader';
import type { SurfaceRequest, SurfaceSection } from '../src/catalog/question-surface';
import {
  contentRuns,
  describeQuestion,
  layoutTextRuns,
} from '../src/catalog/question-surface.worker';
import type { CertId, DisplayLanguage } from '../src/catalog/types';
import './fixtures/init-surface-parser.ts';

const request: SurfaceRequest = {
  section: 'stem',
  order: [],
  width: 240,
  dpr: 1,
  fontSize: 16,
  lineHeight: 24,
  fontWeight: '400',
  fontFamily: 'sans-serif',
  color: '#111',
};

// Use deterministic approximate metrics for exhaustive corpus coverage. Real canvas
// pixels and actual browser fonts are exercised separately by the production E2E suite.
function measure(text: string) {
  return Array.from(text).length * 8;
}

for (const cert of ['ccaf', 'ccao', 'ccdf', 'ccap'] as CertId[]) {
  test(
    cert + ' all question renditions and available solution sections reflow safely',
    async () => {
      const bank = await loadSourceQuestionBank(cert);
      const source = memoryMultilingualSource(bank.qs);
      let rendered = 0;
      for (const question of bank.qs) {
        for (const language of Object.keys(question.questions) as DisplayLanguage[]) {
          const view = await readQuestionView(
            source,
            question.id,
            false,
            undefined,
            language,
            undefined,
          );
          const descriptor = describeQuestion(view, cert, language);
          assert.ok(!('a' in descriptor) && !('q' in descriptor) && !('e' in descriptor));
          assert.ok(descriptor.o.every((choice) => Object.keys(choice).join(',') === 'k'));
          const order = view.o.map(({ k }) => k).reverse();
          const sections: [SurfaceSection, string | undefined][] = [
            ['stem', undefined],
            ...order.map((key): [SurfaceSection, string] => ['choice', key]),
          ];

          function verify(section: SurfaceSection, choiceKey?: string) {
            const runs = contentRuns(view, { ...request, order, section, choiceKey });
            assert.ok(
              runs.some(({ text }) => text.trim()),
              'Non-empty question surface expected',
            );
            const narrow = layoutTextRuns(runs, { ...request, width: 240 }, measure);
            const wide = layoutTextRuns(runs, { ...request, width: 800 }, measure);
            assert.ok(narrow.height >= wide.height && wide.height > 0, 'Invalid responsive height');
            assert.ok(
              narrow.fragments.every(
                ({ x, y, text }) => x >= 0 && y >= 0 && x + measure(text) <= 240,
              ),
              'Text exceeds mobile surface',
            );
            assert.equal(
              narrow.fragments
                .map(({ text }) => text)
                .join('')
                .replace(/\s/gu, ''),
              wide.fragments
                .map(({ text }) => text)
                .join('')
                .replace(/\s/gu, ''),
              'Responsive rendering changed content',
            );
            rendered++;
          }

          for (const [section, key] of sections) verify(section, key);
          for (const solutionLanguage of Object.keys(question.questions) as DisplayLanguage[]) {
            const solution = await readQuestionView(
              source,
              question.id,
              true,
              undefined,
              language,
              solutionLanguage,
            );
            const summary = describeQuestion(solution, cert, language, solutionLanguage);
            assert.deepEqual(summary.a, question.correctChoiceIds);
            const solutionSections: SurfaceSection[] = [];
            if (summary.hasExplanation) solutionSections.push('explanation');
            if (summary.tipInfo) solutionSections.push('tip');
            if (summary.tipInfo?.contrast) solutionSections.push('contrast');
            if (summary.tipInfo?.cues) solutionSections.push('cues');
            for (const section of solutionSections) {
              const runs = contentRuns(solution, { ...request, order, section });
              assert.ok(
                runs.some(({ text }) => text.trim()),
                'Non-empty solution surface expected',
              );
              const layout = layoutTextRuns(runs, request, measure);
              assert.ok(layout.height > 0);
              assert.ok(
                layout.fragments.every(({ x, text }) => x + measure(text) <= request.width),
              );
              rendered++;
            }
          }
        }
      }
      assert.ok(rendered >= bank.qs.length * 2, 'Corpus verification did not visit every question');
      console.log(
        'SURFACE corpus ' + cert + ' questions=' + bank.qs.length + ' sections=' + rendered,
      );
    },
    60_000,
  );
}
