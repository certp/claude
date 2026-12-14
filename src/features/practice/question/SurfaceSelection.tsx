import { Check, Copy, Highlighter, X } from 'lucide-react';
import type { KeyboardEvent, MouseEvent, PointerEvent as ReactPointerEvent } from 'react';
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

const SELECTION_START = 'protected-selection-start';

type Geometry = { width: number; height: number; boxes: GlyphBox[]; textOnly?: boolean };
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
  const pointerType = useRef('');
  const copying = useRef<AbortController>(null);
  const [selection, setSelection] = useState<Selection>();
  const [marks, setMarks] = useState<TextRange[]>([]);
  const [dragging, setDragging] = useState(false);
  const [position, setPosition] = useState<{ left: number; top: number; visible: boolean }>();
  const [feedback, setFeedback] = useState<'idle' | 'pending' | 'copied' | 'error'>('idle');
  const range = selection ? orderedRange(selection.anchor, selection.focus) : undefined;
  const active = range && range.start !== range.end ? range : undefined;
  const selectedBoxes = active ? rangeBoxes(geometry.boxes, active) : [];
  const marked = !!active && marks.some((mark) => overlaps(mark, active));
  const start = active && geometry.boxes.find((box) => box.start === active.start);
  const end = active && geometry.boxes.find((box) => box.end === active.end);

  useEffect(() => {
    function outside(event: Event) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (host.current?.contains(target) || toolbar.current?.contains(target)) return;
      if (
        event instanceof window.MouseEvent &&
        (event.clientX >= document.documentElement.clientWidth ||
          event.clientY >= document.documentElement.clientHeight)
      )
        return;
      suppressClick.current = false;
      setSelection(undefined);
      setFeedback('idle');
    }

    // A touch pointerdown can become a page swipe, and a scrollbar press can
    // become a scroll. Only a completed click or a new selection dismisses.
    document.addEventListener('click', outside, true);
    document.addEventListener(SELECTION_START, outside);
    return () => {
      document.removeEventListener('click', outside, true);
      document.removeEventListener(SELECTION_START, outside);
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
      const scale = rect.width / geometry.width;
      const verticalScale = rect.height / geometry.height;
      const size = toolbar.current.getBoundingClientRect();
      const viewport = window.visualViewport;
      const topEdge = viewport?.offsetTop ?? 0;
      const leftEdge = viewport?.offsetLeft ?? 0;
      const bottomEdge = topEdge + (viewport?.height ?? innerHeight);
      const rightEdge = leftEdge + (viewport?.width ?? innerWidth);
      const first = rangeBoxes(geometry.boxes, currentRange).find(
        (box) =>
          rect.top + (box.y + box.height) * verticalScale > topEdge &&
          rect.top + box.y * verticalScale < bottomEdge &&
          rect.left + (box.x + box.width) * scale > leftEdge &&
          rect.left + box.x * scale < rightEdge,
      );
      if (!first) {
        setPosition({ left: 0, top: 0, visible: false });
        return;
      }
      const y = rect.top + first.y * verticalScale;
      const left = Math.max(
        leftEdge + 8,
        Math.min(rightEdge - size.width - 8, rect.left + first.x * scale),
      );
      const above = y - size.height - 8;
      const below = y + first.height * verticalScale + 12;
      const top = Math.max(
        topEdge + 8,
        Math.min(bottomEdge - size.height - 8, above >= topEdge + 8 ? above : below),
      );
      setPosition({ left, top, visible: true });
    }

    reposition();
    window.addEventListener('scroll', reposition, true);
    window.addEventListener('resize', reposition);
    window.visualViewport?.addEventListener('scroll', reposition);
    window.visualViewport?.addEventListener('resize', reposition);

    return () => {
      window.removeEventListener('scroll', reposition, true);
      window.removeEventListener('resize', reposition);
      window.visualViewport?.removeEventListener('scroll', reposition);
      window.visualViewport?.removeEventListener('resize', reposition);
    };
  }, [geometry, activeStart, activeEnd, dragging]);

  function point(event: Pick<MouseEvent, 'clientX' | 'clientY'>) {
    const rect = host.current!.getBoundingClientRect();

    return {
      x: ((event.clientX - rect.left) * geometry.width) / rect.width,
      y: ((event.clientY - rect.top) * geometry.height) / rect.height,
    };
  }

  function claimSelection() {
    host.current?.dispatchEvent(new Event(SELECTION_START, { bubbles: true }));
    setFeedback('idle');
  }

  function selectRepeatedClick(event: MouseEvent<HTMLSpanElement>) {
    if (pointerType.current !== 'mouse' || event.button !== 0 || event.detail < 2) return;
    if (event.target instanceof Element && event.target.closest('[data-selection-handle]')) return;
    const { x, y } = point(event);
    const box = nearestGlyph(geometry.boxes, x, y);
    if (!box) return;
    if (event.type === 'mousedown') {
      event.preventDefault();
      event.stopPropagation();
    }
    claimSelection();
    host.current?.focus({ preventScroll: true });
    const unit = event.detail >= 3 ? box.paragraph : box.word;
    setSelection({ anchor: unit.start, focus: unit.end, handles: false });
  }

  function begin(event: ReactPointerEvent, handle?: 'start' | 'end') {
    if (!event.isPrimary || event.button !== 0 || gesture.current) return;
    const { x, y } = point(event);
    const box = nearestGlyph(geometry.boxes, x, y);
    const target = host.current;
    if (!box || !target) return;
    suppressClick.current = false;
    pointerType.current = event.pointerType;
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
    // Keep any existing range until a click or a new selection is confirmed.
    // A pointerdown alone is not evidence that the user wants to clear it.
    if (touch) {
      current.timer = setTimeout(() => {
        if (gesture.current !== current || current.moved) return;
        suppressClick.current = true;
        current.selecting = true;
        current.anchor = box.word.start;
        // Touch normally already has implicit capture.
        if (!target.hasPointerCapture(current.pointer)) target.setPointerCapture(current.pointer);
        target.focus({ preventScroll: true });
        claimSelection();
        setSelection({ anchor: box.word.start, focus: box.word.end, handles: current.handles });
      }, 450);
    } else {
      // Capture on the original text target; a simple click still bubbles to the
      // choice. This also preserves a drag that immediately leaves the text.
      target.setPointerCapture(event.pointerId);
      if (!withinChoice) target.focus({ preventScroll: true });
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
      claimSelection();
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
    // Disabling the focused Copy button can move focus to the document body.
    // Keep keyboard ownership on the selected surface during async clipboard writes.
    host.current?.focus({ preventScroll: true });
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
    } else if (event.key === 'Escape' && active) {
      event.preventDefault();
      setSelection(undefined);
    } else if (event.shiftKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault();
      const boundaries = [...new Set(geometry.boxes.flatMap((box) => [box.start, box.end]))];
      const focus = selection?.focus ?? boundaries[0];
      const next =
        event.key === 'ArrowRight'
          ? boundaries.find((index) => index > focus)
          : [...boundaries].reverse().find((index) => index < focus);
      if (next !== undefined) {
        claimSelection();
        setSelection({ anchor: selection?.anchor ?? focus, focus: next, handles: false });
      }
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
        style={geometry.textOnly ? { height: geometry.height + 'px' } : undefined}
        onPointerDown={(event) => begin(event)}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={finish}
        onLostPointerCapture={finish}
        onPointerLeave={(event) => {
          if (!host.current?.hasPointerCapture(event.pointerId)) finish(event);
        }}
        onClick={(event) => {
          if (suppressClick.current) {
            suppressClick.current = false;
            event.preventDefault();
            event.stopPropagation();
            return;
          }
          if (pointerType.current === 'mouse' && event.detail >= 2) {
            selectRepeatedClick(event);
            return;
          }
          setSelection(undefined);
          setFeedback('idle');
        }}
        onMouseDown={selectRepeatedClick}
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
            style={{
              left: position?.left ?? 8,
              top: position?.top ?? 8,
              visibility: position?.visible ? 'visible' : 'hidden',
            }}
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
