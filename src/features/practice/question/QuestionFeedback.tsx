import type { RevealedQuestion } from '#/catalog/types.ts';
import { useUiTranslation } from '#/core/i18n.ts';
import { L, same } from '#/core/utils.ts';

import { Explanation, type ExplanationOptions } from './QuestionExplanation';

export function Feedback({
  question: q,
  selected,
  reveal = false,
  explanationOptions,
}: {
  question: RevealedQuestion;
  selected: string[];
  reveal?: boolean;
  explanationOptions?: ExplanationOptions;
}) {
  const { t } = useUiTranslation();
  const ok = same(selected, q.a),
    none = !selected.length && reveal;
  const letters = q.a
    .map((k) => L(q.o.findIndex((o) => o.k === k)))
    .sort()
    .join(', ');

  return (
    <div
      className={
        'feedback mt-5 rounded-[14px] border px-4 py-4 [&_h4]:mb-1.5 [&_h4]:text-[15px] [&_h4]:font-bold ' +
        (none
          ? 'info border-primary/40 bg-card [&_h4]:text-primary'
          : ok
            ? 'ok border-ok/40 bg-card [&_h4]:text-ok'
            : 'ko border-bad/40 bg-card [&_h4]:text-bad')
      }
    >
      <h4>
        {none ? t('question.reveal') : ok ? t('question.correctBang') : t('question.incorrect')}
      </h4>
      <div className="ans mb-2 text-sm">
        {t('question.rightColon')} <b>{letters}</b>
      </div>
      <Explanation
        question={q}
        {...explanationOptions}
      />
    </div>
  );
}
