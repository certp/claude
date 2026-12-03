import type { CertId, PracticeMode } from '#/catalog/types.ts';

export type MemoryStatus = 'new' | 'learning' | 'wrong' | 'forgotten' | 'good' | 'stale';

export type MemoryEvent = {
  id: string;
  cert: CertId;
  questionId: string;
  correct: boolean;
  at: number;
  mode: PracticeMode;
};

export type MemoryLedger = {
  schema: 'claude-cert-practice-memory';
  version: 1;
  events: MemoryEvent[];
};

export type PackedMemoryLedger = {
  schema: 'claude-cert-practice-memory';
  version: 3;
  questions: [number, string][];
  streams: [string | null, number, string][];
};

export type JournaledState = { memoryPending?: MemoryEvent[] };

export type StorageReader = Pick<Storage, 'getItem'>;

export type StorageWriter = Pick<Storage, 'getItem' | 'setItem'>;

export type BackupStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
