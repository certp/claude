export type SurfaceConcurrency = number | 'adaptive';

const HIGH = 8;
const LOW = 2;
const BURST_MS = 50;
const RECOVERY_MS = 80;

// No timers, browser sniffing or question data. Adapt only to local cancellation
// pressure and useful surface responses, with time-based recovery after idle.
export function createSurfaceConcurrency(mode: SurfaceConcurrency, now = () => performance.now()) {
  let limit = mode === 'adaptive' ? HIGH : mode;
  let lastCancellation = -Infinity;
  let consecutiveCancellations = 0;
  let successes = 0;

  function reset() {
    limit = mode === 'adaptive' ? HIGH : mode;
    lastCancellation = -Infinity;
    consecutiveCancellations = 0;
    successes = 0;
  }

  return {
    limit() {
      if (mode === 'adaptive' && now() - lastCancellation >= RECOVERY_MS) reset();

      return limit;
    },
    cancelled() {
      if (mode !== 'adaptive') return;
      const time = now();
      consecutiveCancellations =
        time - lastCancellation <= BURST_MS ? consecutiveCancellations + 1 : 1;
      lastCancellation = time;
      successes = 0;
      if (consecutiveCancellations >= 2) limit = LOW;
    },
    completed() {
      if (mode !== 'adaptive') return;
      if (limit === HIGH) return;
      if (++successes >= 4) reset();
    },
    reset,
  };
}
