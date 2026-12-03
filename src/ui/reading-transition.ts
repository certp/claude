import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

const FRAME_SELECTOR = '[data-reading-frame]';
const listeners = new Set<() => void>();
let active: { cancel: () => void } | undefined;

function readingFrame() {
  const review = document.getElementById('exam-review');
  const main = document.getElementById('main-slot');

  return (
    review?.querySelector<HTMLElement>(FRAME_SELECTOR) ??
    main?.querySelector<HTMLElement>(FRAME_SELECTOR)
  );
}

function subscribe(listener: () => void) {
  listeners.add(listener);

  return () => listeners.delete(listener);
}

function notify() {
  document.documentElement.toggleAttribute('data-reading-transition', !!active);
  for (const listener of listeners) listener();
}

export function useReadingTransitionPending() {
  return useSyncExternalStore(
    subscribe,
    () => !!active,
    () => false,
  );
}

export function canSelectReadingAnswer() {
  return !active && readingFrame()?.dataset.readingStatus === 'ready';
}

function waitForPaint(signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    function finish() {
      observer.disconnect();
      signal.removeEventListener('abort', finish);
      resolve();
    }

    function check() {
      const frame = readingFrame();
      if (signal.aborted || !frame || frame.dataset.readingStatus !== 'loading') finish();
    }

    const observer = new MutationObserver(check);

    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-reading-status'],
    });
    signal.addEventListener('abort', finish, { once: true });
    check();
  });
}

// Native snapshots only cover an actual committed transition. A newer request
// cancels the old snapshot and applies both updates in order, exactly once.
export function changeReadingView(update: () => void) {
  if (active) {
    active.cancel();
    update();

    return;
  }
  if (!document.startViewTransition || readingFrame()?.dataset.readingStatus !== 'ready') {
    update();

    return;
  }

  const controller = new AbortController();
  let committed = false;
  let transition: ViewTransition | undefined;

  function commit() {
    if (committed) return;
    committed = true;
    flushSync(update);
  }

  function finish() {
    controller.abort();
    if (active !== operation) return;
    active = undefined;
    notify();
  }

  const operation = {
    cancel() {
      controller.abort();
      transition?.skipTransition();
      commit();
      finish();
    },
  };

  active = operation;
  notify();
  try {
    transition = document.startViewTransition(async () => {
      commit();
      await waitForPaint(controller.signal);
    });
    // Browser-driven cancellation (including hidden tabs and native time
    // limits) releases the observer without pretending a frame has painted.
    void transition.ready.catch(() => controller.abort());
    void transition.finished.then(finish, finish);
  } catch {
    operation.cancel();
  }
}
