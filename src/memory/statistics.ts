import type { MemoryLedger, MemoryStatus } from './types';

const MINUTE = 60_000;
const REVIEW_MINUTES = [10, 30, 90, 180, 360];
const WRONG_MINUTES = 5;
const MASTERED_STAGE = 2;
const INITIAL_HALF_LIFE = 45 * MINUTE;
const MAX_HALF_LIFE = 30 * 24 * 60 * MINUTE;
const READY_THRESHOLD = 0.8;

const blankMemoryStats = () => ({
  right: 0,
  wrong: 0,
  streak: 0,
  lastAt: 0,
  lastWrongAt: 0,
  stage: -1,
  dueAt: 0,
  stability: 0,
  reinforcedAt: 0,
  lapsed: false,
  everMastered: false,
});

export type MemoryStats = ReturnType<typeof blankMemoryStats>;

function buildMemoryIndex(ledger: MemoryLedger) {
  const index = new Map<string, MemoryStats>();
  const events = ledger.events.slice().sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
  for (const e of events) {
    const key = e.cert + ':' + e.questionId;
    const s = index.get(key) || blankMemoryStats();
    if (e.correct) {
      s.right++;
      s.streak++;
      // Early retries count towards history, never towards spaced mastery.
      if (!s.dueAt || e.at >= s.dueAt) {
        s.stage = Math.min(s.stage + 1, REVIEW_MINUTES.length - 1);
        s.dueAt = e.at + REVIEW_MINUTES[s.stage] * MINUTE;
        s.stability = Math.min(MAX_HALF_LIFE, s.stability ? s.stability * 3 : INITIAL_HALF_LIFE);
        s.reinforcedAt = e.at;
      }
      if (s.stage >= MASTERED_STAGE) {
        s.everMastered = true;
        s.lapsed = false;
      }
    } else {
      s.wrong++;
      s.streak = 0;
      s.lastWrongAt = e.at;
      s.stage = -1;
      s.stability = 0;
      s.reinforcedAt = 0;
      s.dueAt = e.at + WRONG_MINUTES * MINUTE;
      if (s.everMastered) s.lapsed = true;
    }
    s.lastAt = e.at;
    index.set(key, s);
  }
  return index;
}

function memoryDue(s: MemoryStats, now = Date.now()) {
  return s.dueAt > 0 && now >= s.dueAt;
}

function memoryDueLabel(s: MemoryStats, now: number) {
  if (!s.dueAt) return null;
  if (memoryDue(s, now)) return { key: 'memory.due' };
  const minutes = Math.ceil((s.dueAt - now) / MINUTE);

  return minutes < 60
    ? { key: 'memory.reviewMinutes', count: minutes }
    : { key: 'memory.reviewHours', count: Math.ceil(minutes / 60) };
}

// Stability is a heuristic half-life, independent of the scheduled review interval.
function memoryRetention(s: MemoryStats, at: number) {
  if (!s.stability) return 0;
  const elapsed = Math.max(0, at - s.reinforcedAt);

  return 2 ** (-elapsed / s.stability);
}

function memoryStatus(s: MemoryStats, now = Date.now()): MemoryStatus {
  if (!s.right && !s.wrong) return 'new';
  if (s.lapsed) return 'forgotten';
  if (s.stage < 0) return 'wrong';
  if (s.stage >= MASTERED_STAGE)
    return memoryRetention(s, now) < READY_THRESHOLD ? 'stale' : 'good';
  return 'learning';
}

function examReadiness(s: MemoryStats, now: number, deadline?: number) {
  if (!deadline || deadline <= now) return null;
  if (!s.right && !s.wrong) return 'unseen';
  if (s.stage >= MASTERED_STAGE && !s.lapsed && memoryRetention(s, deadline) >= READY_THRESHOLD)
    return 'ready';

  return 'review';
}

// In the final hour, allow an extra check of at-risk items, but not immediate repeats.
function examReviewPriority(s: MemoryStats, now: number, deadline?: number) {
  const status = memoryStatus(s, now);
  if (status === 'new') return 1;
  if (!memoryDue(s, now)) {
    const finalHour = deadline && deadline > now && deadline - now <= 60 * MINUTE;
    const canCheck = now - s.lastAt >= WRONG_MINUTES * MINUTE;
    if (!finalHour || !canCheck || examReadiness(s, now, deadline) !== 'review') return Infinity;
  }
  if (status === 'wrong' || status === 'forgotten') return 0;

  return status === 'learning' ? 2 : 3;
}

function memoryMatches(s: MemoryStats, filter: string, now = Date.now(), deadline?: number) {
  const status = memoryStatus(s, now);

  return (
    filter === 'all' ||
    (filter === 'exam-risk'
      ? examReadiness(s, now, deadline) === 'review'
      : filter === 'focus'
        ? Number.isFinite(examReviewPriority(s, now, deadline))
        : filter === 'due'
          ? memoryDue(s, now)
          : filter === 'weak'
            ? status === 'wrong' || status === 'forgotten'
            : filter === 'ever-wrong'
              ? s.wrong > 0
              : filter === status)
  );
}

export {
  blankMemoryStats,
  buildMemoryIndex,
  examReadiness,
  examReviewPriority,
  memoryDue,
  memoryDueLabel,
  memoryRetention,
  memoryStatus,
  memoryMatches,
};
