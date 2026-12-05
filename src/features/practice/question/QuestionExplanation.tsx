import React, { useLayoutEffect, useRef } from 'react';

import { legacyHtml, resolveChoiceReferences } from '#/catalog/question-format.ts';
import type { RevealedQuestion } from '#/catalog/types.ts';
import { useUiTranslation } from '#/core/i18n.ts';
import { useExplanationLanguage } from '#/core/useLanguagePreference.ts';
import { Button } from '#/ui/components/button.tsx';

import { CopyQuestionButton } from './CopyQuestionButton';
import { LanguageSelect } from './LanguageSelect';
import { ProtectedContent } from './ProtectedContent';
import { Rich } from './Rich';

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

export type ExplanationOptions = {
  switchLanguage?: boolean;
  loading?: boolean;
  error?: Error;
  retry?: () => void;
};

function ExplanationLanguageSelect() {
  const [, preference, setPreference] = useExplanationLanguage();

  return (
    <LanguageSelect
      id="explanation-language-select"
      kind="explanation"
      language={preference}
      onChange={setPreference}
      compact
    />
  );
}

export function Explanation({
  question: q,
  switchLanguage = false,
  loading = false,
  error,
  retry,
}: { question: RevealedQuestion } & ExplanationOptions) {
  const { t } = useUiTranslation();
  const explanation = 'kind' in q ? q.hasExplanation : legacyHtml(q.e ?? '').trim();
  const resolved =
    typeof explanation === 'string' && explanation
      ? resolveChoiceReferences(explanation, q.o)
      : null;
  const region = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const lastSize = useRef<{ id: string; height: number } | null>(null);

  // Preserve document geometry through loading, including when the final
  // translation is much shorter. Release only height that cannot clamp scrolling.
  useLayoutEffect(() => {
    const element = region.current;
    const body = content.current;
    if (!element || !body) return;
    const previous = lastSize.current;
    if (previous?.id !== q.id) element.style.minHeight = '';
    if (loading || error) {
      element.style.minHeight = previous?.id === q.id ? previous.height + 'px' : '';

      return;
    }

    function measure() {
      if (!element || !body) return;
      if (body.querySelector('[data-surface-status="loading"]')) return;
      const viewport = document.scrollingElement;
      const natural = Math.ceil(body.getBoundingClientRect().height);
      const slack = viewport
        ? Math.max(0, viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop)
        : 0;
      const needed = Math.ceil(element.getBoundingClientRect().height - slack);
      // Reserve the measured height before React removes the previous locale.
      // Firefox can clamp the scroll offset during the intermediate layout.
      const height = Math.max(natural, needed);
      element.style.minHeight = height + 'px';
      lastSize.current = { id: q.id, height };
    }

    function release() {
      if (element?.style.minHeight) measure();
    }

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(body);
    const surfaces = new MutationObserver(measure);
    surfaces.observe(body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-surface-status'],
    });
    window.addEventListener('scroll', release, { passive: true });
    window.addEventListener('resize', release);

    return () => {
      observer.disconnect();
      surfaces.disconnect();
      window.removeEventListener('scroll', release);
      window.removeEventListener('resize', release);
    };
  }, [q.id, loading, error]);

  return (
    <div
      ref={region}
      className="flow-root [overflow-anchor:none]"
      aria-busy={loading}
    >
      <div
        ref={content}
        className="flow-root"
      >
        <div className="why rich min-w-0 text-sm leading-relaxed [overflow-wrap:anywhere] text-ink max-md:text-base 3xl:text-base [&_a]:text-primary [&_a]:underline [&_ol]:my-[.4em] [&_ol]:mb-[.8em] [&_ol]:list-decimal [&_ol]:pl-[1.4em] [&_p]:mb-[.75em] [&_p:last-child]:mb-0 [&_pre]:max-w-full [&_pre]:overflow-auto [&_pre]:rounded-[10px] [&_pre]:bg-surface-alt [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto [&_ul]:my-[.4em] [&_ul]:mb-[.8em] [&_ul]:list-disc [&_ul]:pl-[1.4em]">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <b>{t('question.explanation')}</b>
            <div className="flex items-center gap-1">
              {switchLanguage && <ExplanationLanguageSelect />}
              {'kind' in q && q.hasExplanation && !loading && !error && (
                <CopyQuestionButton
                  question={q}
                  section="explanation"
                />
              )}
            </div>
          </div>
          {loading ? (
            <p role="status">{t('loading.explanation')}</p>
          ) : error ? (
            <div role="alert">
              <p>{t('loading.explanationError')}</p>
              <Button
                variant="outline"
                size="sm"
                onClick={retry}
              >
                {t('common.retry')}
              </Button>
            </div>
          ) : 'kind' in q && q.hasExplanation ? (
            <ProtectedContent
              question={q}
              section="explanation"
            />
          ) : resolved !== null ? (
            <Rich html={resolved} />
          ) : explanation ? (
            <p role="status">{t('question.invalidExplanation')}</p>
          ) : (
            <p
              className="rounded-md bg-surface-alt px-3 py-2 text-muted"
              data-explanation-empty="true"
              role="status"
            >
              {t('missingExplanation')}
            </p>
          )}
        </div>
        {!loading && !error && <AnswerTip question={q} />}
      </div>
    </div>
  );
}
