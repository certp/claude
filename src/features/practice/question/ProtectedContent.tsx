import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { releaseSurfaceFrame } from '#/catalog/question-surface.ts';
import type {
  GlyphBox,
  QuestionPresentation,
  SurfaceRequest,
  SurfaceSection,
} from '#/catalog/question-surface.ts';
import { copyWorkerSelection, renderWorkerSurface } from '#/catalog/question-worker-client.ts';
import { useUiTranslation } from '#/core/i18n.ts';

import { SurfaceSelection } from './SurfaceSelection';

type Props = {
  question: QuestionPresentation;
  section: SurfaceSection;
  choiceKey?: string;
  className?: string;
};

// React owns layout and the canvas element; only the worker receives text during rendering.
// A transferred pixel buffer is drawn and cleared immediately, never retained in React state.
export function ProtectedContent(props: Props) {
  const { question, section, choiceKey } = props;
  const solution = section !== 'stem' && section !== 'choice';

  return (
    <ProtectedCanvas
      key={JSON.stringify([
        question.cert,
        question.id,
        section,
        choiceKey,
        solution && question.a !== undefined,
      ])}
      {...props}
    />
  );
}

function ProtectedCanvas({ question, section, choiceKey, className }: Props) {
  const { t } = useUiTranslation();
  const container = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<{ key: string; status: 'loading' | 'ready' | 'error' }>();
  const [attempt, setAttempt] = useState(0);
  const [geometry, setGeometry] = useState<{
    key: string;
    width: number;
    height: number;
    boxes: GlyphBox[];
    textOnly?: boolean;
  }>();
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
  const hasPainted = state?.status === 'ready';
  useLayoutEffect(() => {
    const target = canvas.current;

    return () => {
      if (!target) return;
      target.width = 0;
      target.height = 0;
    };
  }, []);
  useEffect(() => {
    const host = container.current;
    const target = canvas.current;
    if (!host || !target) return;
    const reference = { id, cert, language, explanationLanguage, reveal };
    let active = true;
    let pending: AbortController | undefined;
    let signature = '';
    let scheduled = false;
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
        selectable: true,
      };
      const next = JSON.stringify(request);
      if (signature === next) return;
      signature = next;
      pending?.abort();
      const controller = new AbortController();
      pending = controller;
      // The existing canvas remains visible during a same-question locale change.
      // Its old pixels are replaced synchronously when the new frame arrives.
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
              frame.pixels.length !== frame.pixelWidth * frame.pixelHeight * 4 ||
              (frame.textHeight !== undefined &&
                (!Number.isSafeInteger(frame.textHeight) ||
                  frame.textHeight <= 0 ||
                  frame.textHeight > frame.height))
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
            setGeometry(
              frame.geometry
                ? {
                    key,
                    width: frame.width,
                    height: frame.textHeight ?? frame.height,
                    boxes: frame.geometry,
                    textOnly: frame.textHeight !== undefined,
                  }
                : undefined,
            );
            setState({ key, status: 'ready' });
          } catch {
            if (active && !controller.signal.aborted) {
              target.width = 0;
              target.height = 0;
              setState({ key, status: 'error' });
            }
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
            target.width = 0;
            target.height = 0;
            setState({ key, status: 'error' });
          }
        },
      );
    }

    function schedule() {
      // A native view transition may suppress animation frames while waiting
      // for the worker. Schedule without depending on the rendering clock.
      if (!active || scheduled) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        render();
      });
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
    render();

    return () => {
      active = false;
      pending?.abort();
      resize.disconnect();
      theme.disconnect();
      dark.removeEventListener('change', schedule);
      window.removeEventListener('resize', schedule);
    };
    // The key contains the stable question identity, section, language, and option order.
  }, [key, order, section, choiceKey, id, cert, language, explanationLanguage, reveal]);

  return (
    <span
      ref={container}
      className={'relative block w-full min-w-0 ' + (className ?? '')}
      lang={solution ? (explanationLanguage ?? language) : language}
      data-surface-language={solution ? (explanationLanguage ?? language) : language}
      data-surface-section={section}
      data-surface-status={status}
      aria-busy={status === 'loading'}
    >
      <canvas
        ref={canvas}
        width={1}
        height={1}
        role="img"
        aria-label={t('question.surfaceLabel')}
        className="block h-0 w-full"
        style={{ visibility: hasPainted && status !== 'error' ? 'visible' : 'hidden' }}
      />
      {status === 'ready' && geometry?.key === key && !!geometry.boxes.length && (
        <SurfaceSelection
          key={key}
          geometry={geometry}
          withinChoice={section === 'choice'}
          read={(range, signal) =>
            copyWorkerSelection(
              { id, cert, language, explanationLanguage, reveal },
              { section, choiceKey, order: JSON.parse(order) as string[] },
              range,
              signal,
            )
          }
        />
      )}
      {status === 'loading' && !hasPainted && (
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
