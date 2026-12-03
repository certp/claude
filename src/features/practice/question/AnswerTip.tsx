import React from 'react';

import type { RevealedQuestion } from '#/catalog/types.ts';
import { useUiTranslation } from '#/core/i18n.ts';
import { ProtectedContent } from '#/practice/question/ProtectedContent.tsx';

export function AnswerTip({ question: q }: { question: RevealedQuestion }) {
  const { t } = useUiTranslation();
  if ('kind' in q) {
    const tip = q.tipInfo;
    if (!tip) return null;
    return (
      <aside className="answer-tip mt-3.5 rounded-xl border border-line bg-surface p-3 text-sm leading-relaxed text-ink">
        <h5 className="mb-1 font-bold">
          {tip.caution ? t('question.caution') : t('question.tip')}
        </h5>
        <ProtectedContent
          question={q}
          section="tip"
        />
        {tip.contrast && (
          <>
            <b>{t('question.contrast')}</b>
            <ProtectedContent
              question={q}
              section="contrast"
            />
          </>
        )}
        {tip.cues && (
          <>
            <b>{t('question.cues')}</b>
            <ProtectedContent
              question={q}
              section="cues"
            />
          </>
        )}
      </aside>
    );
  }
  const tip = q.tip;
  if (!tip || typeof tip.text !== 'string') return null;
  const caution = tip.kind === 'caution';
  const cues = !caution && Array.isArray(tip.cues) ? tip.cues : [];

  return (
    <aside
      className={
        'answer-tip mt-3.5 rounded-[10px] border border-l-[3px] border-line bg-surface px-3.5 py-3 text-sm leading-[1.65] [overflow-wrap:anywhere] text-ink [&_code]:[overflow-wrap:anywhere] [&_code]:whitespace-normal [&_h5]:mb-1.5 [&_h5]:font-bold ' +
        (caution ? 'caution border-l-bad!' : 'border-l-accent!')
      }
    >
      <h5>{caution ? t('question.caution') : t('question.tip')}</h5>
      <p>{tip.text}</p>
      {!caution && tip.contrast && (
        <p className="tip-contrast mt-2 border-t border-dashed border-line pt-2">
          <b>{t('question.contrast')}</b> {tip.contrast}
        </p>
      )}
      {cues.length > 0 && (
        <div className="tip-keywords mt-2 text-[13px] text-muted">
          <b>{t('question.cues')}</b>{' '}
          {cues.map((cue, i) => (
            <React.Fragment key={i}>
              {i > 0 ? ' · ' : ''}
              <code>{cue.label || cue.phrase}</code>
            </React.Fragment>
          ))}
        </div>
      )}
    </aside>
  );
}
