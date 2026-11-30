import { MEMORY_DAY } from './ledger.ts';
import type { MemoryLedger, MemoryStatus } from './types';

/* BEGIN MEMORY STATISTICS */
const blankMemoryStats = () => ({
  right: 0,
  wrong: 0,
  streak: 0,
  lastAt: 0,
  lastWrongAt: 0,
  lapsed: false,
  everMastered: false,
});

export type MemoryStats = ReturnType<typeof blankMemoryStats>;

const memoryMastered = (s: MemoryStats) => s.streak >= 3 && s.right * 5 >= (s.right + s.wrong) * 4;

function buildMemoryIndex(ledger: MemoryLedger) {
  const index = new Map<string, MemoryStats>();
  const events = ledger.events.slice().sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
  for (const e of events) {
    const key = e.cert + ':' + e.questionId;
    const s = index.get(key) || blankMemoryStats();
    if (e.correct) {
      s.right++;
      s.streak++;
    } else {
      s.wrong++;
      s.streak = 0;
      s.lastWrongAt = e.at;
      if (s.everMastered) s.lapsed = true;
    }
    s.lastAt = e.at;
    if (memoryMastered(s)) {
      s.everMastered = true;
      s.lapsed = false;
    }
    index.set(key, s);
  }
  return index;
}

function memoryStatus(s: MemoryStats, now = Date.now()): MemoryStatus {
  const total = s.right + s.wrong;
  if (!total) return 'new';
  if (memoryMastered(s)) return now - s.lastAt >= 7 * MEMORY_DAY ? 'stale' : 'good';
  if (s.lapsed) return 'forgotten';
  if (s.wrong >= 2 && s.wrong * 2 >= total) return 'wrong';
  return 'learning';
}

function memoryMatches(s: MemoryStats, filter: string, now = Date.now()) {
  const status = memoryStatus(s, now);

  return (
    filter === 'all' ||
    (filter === 'weak'
      ? status === 'wrong' || status === 'forgotten'
      : filter === 'ever-wrong'
        ? s.wrong > 0
        : filter === status)
  );
}
/* END MEMORY STATISTICS */

/* END MEMORY STATS */

export { blankMemoryStats, buildMemoryIndex, memoryStatus, memoryMatches };
