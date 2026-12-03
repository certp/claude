import { AlertCircle, Check, Copy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import type { CopyRequest, QuestionPresentation } from '../catalog/question-surface';
import { copyWorkerQuestion } from '../catalog/question-worker-client';
import { useUiTranslation } from '../core/i18n';
import { Button } from './components/button';

export function CopyQuestionButton({
  question,
  section,
}: {
  question: QuestionPresentation;
  section: CopyRequest['copy'];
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
  section: CopyRequest['copy'];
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
      const clipboard = navigator.clipboard;
      if (!clipboard) throw new Error('Clipboard unavailable');
      // Safari requires initiating the clipboard write within the original click.
      if (typeof ClipboardItem !== 'undefined' && typeof clipboard.write === 'function') {
        const blob = copyWorkerQuestion(question, section, controller.signal).then((text) => {
          controller.signal.throwIfAborted();
          return new Blob([text], { type: 'text/plain' });
        });
        await clipboard.write([new ClipboardItem({ 'text/plain': blob })]);
      } else {
        const text = await copyWorkerQuestion(question, section, controller.signal);
        controller.signal.throwIfAborted();
        await clipboard.writeText(text);
      }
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
        className="max-[760px]:size-11"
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
