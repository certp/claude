import { useEffect, useRef, useState } from 'react';

import { releaseSurfaceFrame } from '#/catalog/question-surface.ts';
import type {
  QuestionPresentation,
  SurfaceRequest,
  SurfaceSection,
} from '#/catalog/question-surface.ts';
import { renderWorkerSurface } from '#/catalog/question-worker-client.ts';
import { useUiTranslation } from '#/core/i18n.ts';

type Props = {
  question: QuestionPresentation;
  section: SurfaceSection;
  choiceKey?: string;
  className?: string;
};

// React owns layout and the canvas element; only the worker ever receives the text.
// A transferred pixel buffer is drawn and cleared immediately, never retained in React state.
export function ProtectedContent({ question, section, choiceKey, className }: Props) {
  const { t } = useUiTranslation();
  const container = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<{ key: string; status: 'loading' | 'ready' | 'error' }>();
  const [attempt, setAttempt] = useState(0);
  const order = JSON.stringify(question.o.map(({ k }) => k));
  const { id, cert, language } = question;
  const solution = section !== 'stem' && section !== 'choice';
  const explanationLanguage = solution ? question.explanationLanguage : undefined;
  const reveal = solution && question.a !== undefined;
  const key = JSON.stringify([
    cert,
    id,
    language,
    explanationLanguage,
    reveal,
    section,
    choiceKey,
    order,
    attempt,
  ]);

  const status = state?.key === key ? state.status : 'loading';
  useEffect(() => {
    const host = container.current;
    const target = canvas.current;
    if (!host || !target) return;
    const reference = { id, cert, language, explanationLanguage, reveal };
    let active = true;
    let pending: AbortController | undefined;
    let signature = '';
    let scheduled = 0;
    let retry = 0;

    function render() {
      if (!active || !host || !target) return;
      const width = Math.floor(host.getBoundingClientRect().width);
      if (width < 1) return;
      const style = getComputedStyle(host);
      const fontSize = Number.parseFloat(style.fontSize) || 16;
      const request: SurfaceRequest = {
        section,
        choiceKey,
        order: JSON.parse(order) as string[],
        width: Math.min(4096, width),
        dpr: Math.max(1, Math.min(3, window.devicePixelRatio || 1)),
        fontSize,
        lineHeight: Math.max(fontSize, Number.parseFloat(style.lineHeight) || fontSize * 1.5),
        fontWeight: style.fontWeight,
        fontStyle: style.fontStyle === 'italic' ? 'italic' : 'normal',
        fontFamily: style.fontFamily,
        color: style.color,
      };
      const next = JSON.stringify(request);
      if (signature === next) return;
      signature = next;
      pending?.abort();
      const controller = new AbortController();
      pending = controller;
      setState((previous) =>
        previous?.key === key && previous.status === 'ready'
          ? previous
          : { key, status: 'loading' },
      );
      void renderWorkerSurface(reference, request, controller.signal).then(
        (frame) => {
          try {
            if (!active || controller.signal.aborted) return;
            if (
              frame.width !== request.width ||
              !Number.isSafeInteger(frame.height) ||
              frame.height <= 0 ||
              frame.pixelWidth !== Math.ceil(request.width * request.dpr) ||
              frame.pixelHeight !== Math.ceil(frame.height * request.dpr) ||
              frame.pixels.length !== frame.pixelWidth * frame.pixelHeight * 4
            )
              throw new Error('Invalid protected frame');
            target.width = frame.pixelWidth;
            target.height = frame.pixelHeight;
            target.style.height = frame.height + 'px';
            const context = target.getContext('2d');
            if (!context) throw new Error('Canvas context unavailable');
            context.putImageData(
              new ImageData(frame.pixels, frame.pixelWidth, frame.pixelHeight),
              0,
              0,
            );
            // Pixel readback has completed before publishing the ready state.
            target.dataset.renderWidth = String(request.width);
            retry = 0;
            setState({ key, status: 'ready' });
          } catch {
            if (active && !controller.signal.aborted) setState({ key, status: 'error' });
          } finally {
            releaseSurfaceFrame(frame);
          }
        },
        () => {
          if (!active || controller.signal.aborted) return;
          if (retry++ === 0) {
            signature = '';
            schedule();
          } else {
            setState({ key, status: 'error' });
          }
        },
      );
    }

    function schedule() {
      cancelAnimationFrame(scheduled);
      scheduled = requestAnimationFrame(render);
    }

    const resize = new ResizeObserver(schedule);
    const theme = new MutationObserver(schedule);
    resize.observe(host);
    theme.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'style', 'data-theme'],
    });
    window.addEventListener('resize', schedule);
    const dark = matchMedia('(prefers-color-scheme: dark)');
    dark.addEventListener('change', schedule);
    schedule();

    return () => {
      active = false;
      pending?.abort();
      resize.disconnect();
      theme.disconnect();
      dark.removeEventListener('change', schedule);
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(scheduled);
      target.width = 0;
      target.height = 0;
    };
    // The key contains the stable question identity, section, language, and option order.
  }, [key, order, section, choiceKey, id, cert, language, explanationLanguage, reveal]);

  return (
    <span
      ref={container}
      className={'block w-full min-w-0 ' + (className ?? '')}
      lang={solution ? (explanationLanguage ?? language) : language}
      data-surface-language={solution ? (explanationLanguage ?? language) : language}
      data-surface-section={section}
      data-surface-status={status}
      aria-busy={status === 'loading'}
    >
      <canvas
        key={key}
        ref={canvas}
        width={1}
        height={1}
        role="img"
        aria-label={t('question.surfaceLabel')}
        className="block w-full"
        style={{ visibility: status === 'ready' ? 'visible' : 'hidden' }}
      />
      {status === 'loading' && (
        <span className="block text-xs text-muted">{t('question.surfaceLoading')}</span>
      )}
      {status === 'error' && (
        <span
          role="alert"
          className="block text-sm text-bad"
        >
          {t('question.surfaceError')}
          {section !== 'choice' && (
            <button
              type="button"
              className="ml-2 underline"
              onClick={() => setAttempt((value) => value + 1)}
            >
              {t('question.surfaceRetry')}
            </button>
          )}
        </span>
      )}
    </span>
  );
}
