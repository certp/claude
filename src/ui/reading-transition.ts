import { flushSync } from 'react-dom';

const FRAME_SELECTOR = '[data-reading-frame]';
const PENDING_SELECTOR =
  '[aria-busy="true"][data-reading-content], [data-surface-status="loading"]';
const MAX_HOLD_MS = 1500;
let sequence = 0;

function readingFrame() {
  const review = document.getElementById('exam-review');
  const main = document.getElementById('main-slot');

  return review?.querySelector(FRAME_SELECTOR) ?? main?.querySelector(FRAME_SELECTOR);
}

function isPainted(frame: Element | null | undefined) {
  return !!frame && !frame.querySelector(PENDING_SELECTOR);
}

function waitForPaint(frame: Element, revision: number) {
  return new Promise<void>((resolve) => {
    function finish() {
      observer.disconnect();
      window.clearTimeout(timeout);
      resolve();
    }

    function check() {
      const current = readingFrame();
      if (revision !== sequence || !frame.isConnected || isPainted(current)) finish();
    }

    const observer = new MutationObserver(check);
    const timeout = window.setTimeout(finish, MAX_HOLD_MS);

    observer.observe(frame, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['aria-busy', 'data-surface-status'],
    });
    check();
  });
}

// The browser retains only its outgoing visual snapshot while React updates.
// No extra question text, answer data or canvas frames are cached by the app.
export function changeReadingView(update: () => void) {
  const frame = readingFrame();
  const revision = ++sequence;

  if (!document.startViewTransition || !frame || !isPainted(frame)) {
    update();

    return;
  }

  const transition = document.startViewTransition(async () => {
    if (revision !== sequence) return;
    flushSync(update);
    await waitForPaint(frame, revision);
  });

  // A skipped transition (resize, hidden tab, overlapping interaction) is not
  // an application error. The update callback still runs in supported browsers.
  void transition.ready.catch(() => {});
  void transition.finished.catch(() => {});
}
