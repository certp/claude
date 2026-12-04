import { AlertCircle, Check, Copy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import type { QuestionPresentation } from '#/catalog/question-surface.ts';
import { copyWorkerQuestion } from '#/catalog/question-worker-client.ts';
import { useUiTranslation } from '#/core/i18n.ts';
import { writeProtectedClipboard } from '#/ui/clipboard.ts';
import { Button } from '#/ui/components/button.tsx';

export function CopyQuestionButton({
  question,
  section,
}: {
  question: QuestionPresentation;
  section: 'question' | 'explanation';
}) {
  const key = JSON.stringify([
    question.cert,
    question.id,
    question.language,
    question.translationLocale,
    question.explanationLanguage,
    question.o.map(({ k }) => k),
    section,
  ]);

  return (
    <CopyAction
      key={key}
      question={question}
      section={section}
    />
  );
}

function CopyAction({
  question,
  section,
}: {
  question: QuestionPresentation;
  section: 'question' | 'explanation';
}) {
  const { t } = useUiTranslation();
  const [status, setStatus] = useState<'idle' | 'pending' | 'copied' | 'error'>('idle');
  const pending = useRef<AbortController>(null);
  const label = t(section === 'question' ? 'question.copyQuestion' : 'question.copyExplanation');
  const feedback =
    status === 'copied' ? t('question.copied') : status === 'error' ? t('question.copyError') : '';

  useEffect(() => () => pending.current?.abort(), []);

  async function copy() {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setStatus('pending');
    try {
      await writeProtectedClipboard(
        () => copyWorkerQuestion(question, section, controller.signal),
        controller.signal,
      );
      if (!controller.signal.aborted) setStatus('copied');
    } catch {
      if (!controller.signal.aborted) setStatus('error');
    } finally {
      controller.abort();
      pending.current = null;
    }
  }

  const Glyph = status === 'copied' ? Check : status === 'error' ? AlertCircle : Copy;

  return (
    <span className="inline-flex shrink-0 items-center">
      <Button
        variant="ghost"
        size="icon"
        className="max-md:size-11"
        aria-label={label}
        title={feedback || label}
        data-copy-section={section}
        data-copy-status={status}
        disabled={status === 'pending'}
        onClick={() => void copy()}
      >
        <Glyph
          className="size-4"
          aria-hidden="true"
        />
      </Button>
      <span
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {feedback}
      </span>
    </span>
  );
}
