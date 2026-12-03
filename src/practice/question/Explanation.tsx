import { useLayoutEffect, useRef } from 'react';

import type { RevealedQuestion } from '#/catalog/types.ts';
import { useUiTranslation } from '#/core/i18n.ts';
import { useExplanationLanguage } from '#/core/useLanguagePreference.ts';
import { Button } from '#/ui/components/button.tsx';
import { LanguageSelect } from '#/ui/LanguageSelect.tsx';
import { ProtectedContent } from '#/practice/question/ProtectedContent.tsx';
import { resolveChoiceReferences } from '#/catalog/question-format.ts';

import { AnswerTip } from './AnswerTip.tsx';
import { Rich } from './Rich.tsx';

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
  const explanation = 'kind' in q ? q.hasExplanation : q.e?.trim();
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
        <div className="why rich min-w-0 text-sm leading-relaxed [overflow-wrap:anywhere] text-ink opacity-92 min-[1800px]:text-base [&_a]:text-primary [&_a]:underline [&_ol]:my-[.4em] [&_ol]:mb-[.8em] [&_ol]:list-decimal [&_ol]:pl-[1.4em] [&_p]:mb-[.75em] [&_p:last-child]:mb-0 [&_pre]:max-w-full [&_pre]:overflow-auto [&_pre]:rounded-[10px] [&_pre]:bg-surface-alt [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto [&_ul]:my-[.4em] [&_ul]:mb-[.8em] [&_ul]:list-disc [&_ul]:pl-[1.4em]">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <b>{t('question.explanation')}</b>
            {switchLanguage && <ExplanationLanguageSelect />}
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
