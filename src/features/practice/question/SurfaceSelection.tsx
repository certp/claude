import { Check, Copy, Highlighter, X } from 'lucide-react';
import type { KeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import type { GlyphBox, TextRange } from '#/catalog/question-surface.ts';
import {
  nearestGlyph,
  orderedRange,
  overlaps,
  rangeBoxes,
  selectionBoundary,
} from '#/catalog/text-selection.ts';
import { useUiTranslation } from '#/core/i18n.ts';
import { writeProtectedClipboard } from '#/ui/clipboard.ts';
import { Button } from '#/ui/components/button.tsx';
import { overlayContainer } from '#/ui/components/overlay-container.ts';

type Geometry = { width: number; height: number; boxes: GlyphBox[] };
type Selection = { anchor: number; focus: number; handles: boolean };
type Gesture = {
  pointer: number;
  x: number;
  y: number;
  timer?: ReturnType<typeof setTimeout>;
  anchor: number;
  selecting: boolean;
  touch: boolean;
  handles: boolean;
  moved: boolean;
};

export function SurfaceSelection({
  geometry,
  read,
  withinChoice = false,
}: {
  geometry: Geometry;
  withinChoice?: boolean;
  read: (range: TextRange, signal: AbortSignal) => Promise<string>;
}) {
  const { t } = useUiTranslation();
  const host = useRef<HTMLSpanElement>(null);
  const toolbar = useRef<HTMLSpanElement>(null);
  const toolbarTouch = useRef<{ button: HTMLButtonElement; id: number; x: number; y: number }>(
    null,
  );
  const gesture = useRef<Gesture | null>(null);
  const suppressClick = useRef(false);
  const copying = useRef<AbortController>(null);
  const [selection, setSelection] = useState<Selection>();
  const [marks, setMarks] = useState<TextRange[]>([]);
  const [dragging, setDragging] = useState(false);
  const [position, setPosition] = useState<{ left: number; top: number }>();
  const [feedback, setFeedback] = useState<'idle' | 'pending' | 'copied' | 'error'>('idle');
  const range = selection ? orderedRange(selection.anchor, selection.focus) : undefined;
  const active = range && range.start !== range.end ? range : undefined;
  const selectedBoxes = active ? rangeBoxes(geometry.boxes, active) : [];
  const marked = !!active && marks.some((mark) => overlaps(mark, active));
  const start = active && geometry.boxes.find((box) => box.start === active.start);
  const end = active && geometry.boxes.find((box) => box.end === active.end);

  useEffect(() => {
    function outside(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (host.current?.contains(target) || toolbar.current?.contains(target)) return;
      suppressClick.current = false;
      setSelection(undefined);
      setFeedback('idle');
    }

    document.addEventListener('pointerdown', outside, true);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      clearTimeout(gesture.current?.timer);
      copying.current?.abort();
    };
  }, []);

  const activeStart = active?.start;
  const activeEnd = active?.end;
  useLayoutEffect(() => {
    if (activeStart === undefined || activeEnd === undefined || dragging) return;
    const currentRange = { start: activeStart, end: activeEnd };

    function reposition() {
      const rect = host.current?.getBoundingClientRect();
      if (!rect || !toolbar.current) return;
      const first = rangeBoxes(geometry.boxes, currentRange)[0];
      if (!first) return;
      const scale = rect.width / geometry.width;
      const verticalScale = rect.height / geometry.height;
      const size = toolbar.current.getBoundingClientRect();
      const y = rect.top + first.y * verticalScale;
      const left = Math.max(8, Math.min(innerWidth - size.width - 8, rect.left + first.x * scale));
      const above = y - size.height - 8;
      const below = y + first.height * verticalScale + 12;
      const top = Math.max(8, Math.min(innerHeight - size.height - 8, above >= 8 ? above : below));
      setPosition({ left, top });
    }

    reposition();
    window.addEventListener('scroll', reposition, true);
    window.addEventListener('resize', reposition);

    return () => {
      window.removeEventListener('scroll', reposition, true);
      window.removeEventListener('resize', reposition);
    };
  }, [geometry, activeStart, activeEnd, dragging]);

  function point(event: ReactPointerEvent) {
    const rect = host.current!.getBoundingClientRect();

    return {
      x: ((event.clientX - rect.left) * geometry.width) / rect.width,
      y: ((event.clientY - rect.top) * geometry.height) / rect.height,
    };
  }

  function begin(event: ReactPointerEvent, handle?: 'start' | 'end') {
    if (!event.isPrimary || event.button !== 0 || gesture.current) return;
    const { x, y } = point(event);
    const box = nearestGlyph(geometry.boxes, x, y);
    const target = host.current;
    if (!box || !target) return;
    suppressClick.current = false;
    const touch = event.pointerType === 'touch';
    const current: Gesture = {
      pointer: event.pointerId,
      x,
      y,
      anchor: selectionBoundary(box, x),
      selecting: false,
      touch,
      handles: touch || event.pointerType === 'pen',
      moved: false,
    };
    gesture.current = current;
    setFeedback('idle');
    if (handle && active && current.handles) {
      event.stopPropagation();
      event.preventDefault();
      suppressClick.current = true;
      current.selecting = true;
      current.anchor = handle === 'start' ? active.end : active.start;
      target.setPointerCapture(event.pointerId);
      target.focus({ preventScroll: true });
      setDragging(true);
      return;
    }
    setSelection(undefined);
    // Do not cancel or retarget a normal answer click. Capture only once a
    // mouse drag or touch long press actually becomes a text selection.
    if (touch) {
      current.timer = setTimeout(() => {
        if (gesture.current !== current || current.moved) return;
        suppressClick.current = true;
        current.selecting = true;
        current.anchor = box.word.start;
        // Touch normally already has implicit capture.
        if (!target.hasPointerCapture(current.pointer)) target.setPointerCapture(current.pointer);
        target.focus({ preventScroll: true });
        setSelection({ anchor: box.word.start, focus: box.word.end, handles: current.handles });
      }, 450);
    } else {
      // Capture on the original text target; a simple click still bubbles to the
      // choice. This also preserves a drag that immediately leaves the text.
      target.setPointerCapture(event.pointerId);
      if (!withinChoice) {
        event.preventDefault();
        target.focus({ preventScroll: true });
      }
    }
  }

  function move(event: ReactPointerEvent) {
    const current = gesture.current;
    if (!current || current.pointer !== event.pointerId) return;
    const { x, y } = point(event);
    if (!current.selecting) {
      const moved = Math.hypot(x - current.x, y - current.y) > (current.touch ? 10 : 5);
      if (!moved) return;
      current.moved = true;
      clearTimeout(current.timer);
      if (current.touch) return;
      current.selecting = true;
      suppressClick.current = true;
      host.current?.focus({ preventScroll: true });
    }
    const box = nearestGlyph(geometry.boxes, x, y);
    if (!box) return;
    event.stopPropagation();
    setSelection({
      anchor: current.anchor,
      focus: selectionBoundary(box, x),
      handles: current.handles,
    });
    setDragging(true);
  }

  function finish(event: ReactPointerEvent) {
    const current = gesture.current;
    if (!current || current.pointer !== event.pointerId) return;
    clearTimeout(current.timer);
    gesture.current = null;
    setDragging(false);
    if (current.selecting || current.moved) {
      suppressClick.current = true;
      event.stopPropagation();
    }
    // Pointer capture is released automatically after pointerup/cancel.
  }

  async function copy() {
    if (!active || copying.current) return;
    const controller = new AbortController();
    copying.current = controller;
    setFeedback('pending');
    try {
      await writeProtectedClipboard(() => read(active, controller.signal), controller.signal);
      if (!controller.signal.aborted) setFeedback('copied');
    } catch {
      if (!controller.signal.aborted) setFeedback('error');
    } finally {
      controller.abort();
      copying.current = null;
    }
  }

  function keyboard(event: KeyboardEvent) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'c' && active) {
      event.preventDefault();
      void copy();
    } else if (event.key === 'Escape') {
      setSelection(undefined);
    } else if (event.shiftKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault();
      const boundaries = [...new Set(geometry.boxes.flatMap((box) => [box.start, box.end]))];
      const focus = selection?.focus ?? boundaries[0];
      const next =
        event.key === 'ArrowRight'
          ? boundaries.find((index) => index > focus)
          : [...boundaries].reverse().find((index) => index < focus);
      if (next !== undefined)
        setSelection({ anchor: selection?.anchor ?? focus, focus: next, handles: false });
    }
  }

  const paint = (box: { x: number; y: number; width: number; height: number }) => ({
    left: (box.x / geometry.width) * 100 + '%',
    top: (box.y / geometry.height) * 100 + '%',
    width: (box.width / geometry.width) * 100 + '%',
    height: (box.height / geometry.height) * 100 + '%',
  });

  const label = t('question.selectionLabel');

  return (
    <>
      <span
        ref={host}
        role={withinChoice ? undefined : 'group'}
        aria-label={withinChoice ? undefined : label}
        tabIndex={withinChoice ? -1 : 0}
        data-selection-overlay
        className="absolute inset-0 cursor-text touch-pan-y outline-none select-none [-webkit-touch-callout:none] focus-visible:ring-2 focus-visible:ring-ring"
        onPointerDown={(event) => begin(event)}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={(event) => {
          finish(event);
          setSelection(undefined);
        }}
        onLostPointerCapture={finish}
        onPointerLeave={(event) => {
          if (!host.current?.hasPointerCapture(event.pointerId)) finish(event);
        }}
        onClick={(event) => {
          if (!suppressClick.current) return;
          suppressClick.current = false;
          event.preventDefault();
          event.stopPropagation();
        }}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if (withinChoice && (event.key === 'Enter' || event.key === ' ')) return;
          keyboard(event);
          if (event.defaultPrevented) event.stopPropagation();
        }}
      >
        {marks
          .flatMap((mark) => rangeBoxes(geometry.boxes, mark))
          .map((box, index) => (
            <span
              key={index}
              data-selection-mark
              aria-hidden="true"
              className="pointer-events-none absolute bg-warn/30"
              style={paint(box)}
            />
          ))}
        {selectedBoxes.map((box, index) => (
          <span
            key={index}
            data-selection-active
            aria-hidden="true"
            className="pointer-events-none absolute bg-primary/25"
            style={paint(box)}
          />
        ))}
        {selection?.handles && start && end && (
          <>
            {(
              [
                ['start', start],
                ['end', end],
              ] as const
            ).map(([edge, box]) => (
              <span
                key={edge}
                aria-hidden="true"
                data-selection-handle={edge}
                className="absolute z-10 grid size-11 -translate-x-1/2 touch-none place-items-center"
                style={{
                  left: ((box.x + (edge === 'end' ? box.width : 0)) / geometry.width) * 100 + '%',
                  top: ((box.y + box.height) / geometry.height) * 100 + '%',
                }}
                onPointerDown={(event) => begin(event, edge)}
              >
                <span className="h-5 w-2 rounded-full bg-primary" />
              </span>
            ))}
          </>
        )}
      </span>
      {active &&
        !dragging &&
        createPortal(
          <span
            ref={toolbar}
            role="group"
            aria-label={label}
            data-selection-toolbar
            className="fixed z-50 inline-flex touch-manipulation items-center rounded-lg border border-line bg-surface p-1 shadow-lg"
            style={{ left: position?.left ?? 8, top: position?.top ?? 8 }}
            onPointerDown={(event) => event.stopPropagation()}
            onPointerUp={(event) => event.stopPropagation()}
            onTouchStart={(event) => {
              const button =
                event.target instanceof Element ? event.target.closest('button') : null;
              const touch = event.changedTouches[0];
              toolbarTouch.current =
                button && touch && event.touches.length === 1
                  ? { button, id: touch.identifier, x: touch.clientX, y: touch.clientY }
                  : null;
            }}
            onTouchCancel={() => {
              toolbarTouch.current = null;
            }}
            onTouchEnd={(event) => {
              const start = toolbarTouch.current;
              toolbarTouch.current = null;
              const touch = Array.from(event.changedTouches).find(
                (item) => item.identifier === start?.id,
              );
              if (!start || !touch || !event.cancelable || event.touches.length) return;
              if (
                Math.hypot(touch.clientX - start.x, touch.clientY - start.y) > 10 ||
                !start.button.contains(document.elementFromPoint(touch.clientX, touch.clientY)) ||
                start.button.disabled
              )
                return;
              // After a long press or handle drag, mobile browsers can suppress
              // the compatibility click. Activate on the trusted touch release,
              // cancel the synthesized click, and retain ordinary mouse/keyboard
              // activation through the shared Button.
              event.preventDefault();
              event.stopPropagation();
              start.button.click();
            }}
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => {
              event.stopPropagation();
              keyboard(event);
            }}
          >
            <Button
              variant="ghost"
              size="icon"
              className="max-md:size-11"
              aria-label={t('question.copySelection')}
              title={t('question.copySelection')}
              data-selection-copy
              disabled={feedback === 'pending'}
              onClick={() => void copy()}
            >
              {feedback === 'copied' ? <Check className="size-4" /> : <Copy className="size-4" />}
            </Button>
            <Button
              variant={marked ? 'secondary' : 'ghost'}
              size="icon"
              className="max-md:size-11"
              aria-label={t(marked ? 'question.removeHighlight' : 'question.highlightSelection')}
              data-selection-highlight
              onClick={() => {
                setMarks((previous) =>
                  marked
                    ? previous.filter((mark) => !overlaps(mark, active))
                    : [...previous, active],
                );
                setSelection(undefined);
              }}
            >
              <Highlighter className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="max-md:size-11"
              aria-label={t('question.clearSelection')}
              onClick={() => setSelection(undefined)}
            >
              <X className="size-4" />
            </Button>
            <span
              aria-live="polite"
              className="sr-only"
            >
              {feedback === 'copied'
                ? t('question.selectionCopied')
                : feedback === 'error'
                  ? t('question.copyError')
                  : ''}
            </span>
          </span>,
          overlayContainer() ?? document.body,
        )}
    </>
  );
}
