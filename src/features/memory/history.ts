import type { CertId, PracticeMode, Answers, Question } from '#/catalog/types.ts';

import {
  MEMORY_KEY,
  emptyMemoryLedger,
  validateMemoryLedger,
  compactMemoryLedger,
  mergeMemoryLedgers,
  MEMORY_SEQUENCE_MAX,
  memoryHex,
  memoryWriterEventId,
} from './ledger.ts';
import type { MemoryEvent, StorageWriter, JournaledState } from './types';

/* BEGIN MEMORY STORAGE */
function readMemoryLedger(storage: StorageWriter = localStorage, migrate = true) {
  const raw = storage.getItem(MEMORY_KEY);
  if (raw === null) return emptyMemoryLedger();
  const value = JSON.parse(raw),
    ledger = validateMemoryLedger(value);
  // Replace the existing key in one atomic setItem, never remove it first.
  // If storage is full/unavailable, keep valid V1/V2 data readable and retry later.
  if (migrate && value.version !== 3) {
    try {
      storage.setItem(MEMORY_KEY, JSON.stringify(compactMemoryLedger(ledger)));
    } catch {}
  }
  return ledger;
}

function writeMemoryEvents(events: MemoryEvent[], storage: StorageWriter = localStorage) {
  const merged = mergeMemoryLedgers(readMemoryLedger(storage, false), {
    ...emptyMemoryLedger(),
    events,
  });
  if (merged.added) storage.setItem(MEMORY_KEY, JSON.stringify(compactMemoryLedger(merged.ledger)));
  else readMemoryLedger(storage); // also migrate on a duplicate-only write
  return merged.added;
}

/* END MEMORY STORAGE */
function memoryEvent(
  cert: CertId,
  questionId: string,
  correct: boolean,
  mode: PracticeMode,
  at = Date.now(),
  id = memoryEventId(),
): MemoryEvent {
  return { id, cert, questionId, correct, at, mode };
}

// Fresh writer per page runtime, never persist/reuse its sequence after reload.
// Pending journal IDs remain unchanged during recovery.
let memoryWriter: string | null = null,
  memorySequence = 0;

function memoryEventId() {
  if (memoryWriter === null || memorySequence === MEMORY_SEQUENCE_MAX) {
    memoryWriter = memoryHex(crypto.getRandomValues(new Uint8Array(16)));
    memorySequence = 0;
  }
  return memoryWriterEventId(memoryWriter, ++memorySequence);
}

function examMemoryEvents(
  cert: CertId,
  ids: string[],
  answers: Answers,
  questions: Record<string, Pick<Question, 'a'>>,
  at = Date.now(),
  makeId = memoryEventId,
): MemoryEvent[] {
  return ids.flatMap((id) => {
    const selected = answers[id] || [];
    if (!selected.length) return [];
    const correct =
      selected.length === questions[id].a.length &&
      selected.every((k) => questions[id].a.includes(k));

    return [memoryEvent(cert, id, correct, 'exam', at, makeId())];
  });
}

// Journal the finalized session before appending events. Recovering the same
// immutable event IDs after interruption is idempotent, including imports.
function flushMemoryState<T extends JournaledState | null>(
  key: string,
  state: T,
  storage: StorageWriter = localStorage,
): T {
  if (!state?.memoryPending?.length) return state;
  const { memoryPending, ...clean } = state;
  writeMemoryEvents(memoryPending, storage);
  storage.setItem(key, JSON.stringify(clean));
  // The journal is optional metadata; every domain field of T is preserved.
  return clean as T;
}

function commitMemoryState<T extends object>(
  key: string,
  next: T,
  events: MemoryEvent[],
  storage: StorageWriter = localStorage,
): { state: T & JournaledState; pending: boolean; error?: unknown } {
  if (!events.length) {
    const { memoryPending: _pending, ...clean } = next as T & JournaledState;
    const state = clean as T & JournaledState;
    storage.setItem(key, JSON.stringify(state));
    return { state, pending: false };
  }
  const journal: T & JournaledState = { ...next, memoryPending: events };
  storage.setItem(key, JSON.stringify(journal));
  try {
    return { state: flushMemoryState(key, journal, storage), pending: false };
  } catch (error) {
    return { state: journal, pending: true, error };
  }
}

export {
  readMemoryLedger,
  writeMemoryEvents,
  memoryEvent,
  examMemoryEvents,
  flushMemoryState,
  commitMemoryState,
};
