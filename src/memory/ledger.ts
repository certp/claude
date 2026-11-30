import type { CertId } from '../catalog/types';
import type { MemoryEvent, MemoryLedger, PackedMemoryLedger } from './types';
/* BEGIN MEMORY STATS */
const MEMORY_KEY = 'ccprac.memory.v1';
const MEMORY_SCHEMA = 'claude-cert-practice-memory';
const MEMORY_DAY = 86400000;
const MEMORY_LABELS = Object.freeze({
  all: 'Tất cả câu hỏi',
  focus: 'Ôn cấp tốc',
  'exam-risk': 'Cần ôn trước thi',
  due: 'Đến hạn ôn',
  weak: 'Hay sai hoặc hay quên',
  'ever-wrong': 'Từng trả lời sai',
  new: 'Chưa luyện tập',
  learning: 'Đang ghi nhớ',
  wrong: 'Cần củng cố',
  forgotten: 'Hay quên',
  good: 'Nhớ tốt',
  stale: 'Cần ôn lại',
});

export type MemoryFilter = keyof typeof MEMORY_LABELS;

const memoryFilterValue = (value: unknown): MemoryFilter =>
  typeof value === 'string' && Object.hasOwn(MEMORY_LABELS, value)
    ? (value as MemoryFilter)
    : 'all';

// The in-memory ledger remains an event list; only the persisted wire format is compact.
const emptyMemoryLedger = (): MemoryLedger => ({ schema: MEMORY_SCHEMA, version: 1, events: [] });

const invalidMemoryFormat = () =>
  Error('File không đúng định dạng thống kê hoặc phiên bản chưa được hỗ trợ.');

const invalidMemoryEvent = () => Error('File có lượt trả lời không hợp lệ.');

const validMemoryQuestion = (cert: unknown, id: unknown) =>
  typeof cert === 'string' &&
  ['ccaf', 'ccao', 'ccdf', 'ccap'].includes(cert) &&
  typeof id === 'string' &&
  id.length > 0 &&
  id.length <= 128;

const validMemoryTime = (at: unknown): at is number =>
  typeof at === 'number' && Number.isSafeInteger(at) && at > 0 && at <= 8640000000000000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/* BEGIN MEMORY CODEC */
const MEMORY_CERTS: CertId[] = ['ccaf', 'ccao', 'ccdf', 'ccap'];
const MEMORY_WRITER_ID = /^w([0-9a-f]{32})_([0-9a-z]{10})$/;
const MEMORY_HEX_ID = /^[0-9a-f]{32}$/;
const MEMORY_SEQUENCE_MAX = 36 ** 10 - 1;

function memoryHex(bytes: ArrayLike<number>) {
  return Array.from(bytes, (n) => n.toString(16).padStart(2, '0')).join('');
}

function memoryUnhex(hex: string) {
  return Uint8Array.from({ length: hex.length / 2 }, (_, i) =>
    parseInt(hex.slice(i * 2, i * 2 + 2), 16),
  );
}

function memoryBase64(
  bytes: ArrayLike<number> & { slice(start: number, end: number): ArrayLike<number> },
) {
  // Chunked conversion avoids argument-count limits on large histories.
  const chunks = [];
  for (let i = 0; i < bytes.length; i += 8192)
    chunks.push(String.fromCharCode(...Array.from(bytes.slice(i, i + 8192))));
  return btoa(chunks.join(''));
}

function memoryUnbase64(text: unknown) {
  if (typeof text !== 'string' || text.length % 4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(text))
    throw invalidMemoryEvent();
  const raw = atob(text);
  if (btoa(raw) !== text) throw invalidMemoryEvent();
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

// Base-128 unsigned varints use arithmetic, not 32-bit shifts, to preserve
// exact millisecond timestamps over the entire safe integer range.
function memoryPutInt(out: number[], n: number) {
  if (!Number.isSafeInteger(n) || n < 0) throw invalidMemoryEvent();
  while (n >= 128) {
    out.push((n % 128) + 128);
    n = Math.floor(n / 128);
  }
  out.push(n);
}

function memoryReader(bytes: Uint8Array) {
  let i = 0;

  return {
    done: () => i === bytes.length,
    int() {
      let n = 0,
        scale = 1;
      for (let count = 0; count < 8; count++) {
        if (i >= bytes.length) throw invalidMemoryEvent();
        const b = bytes[i++];
        n += (b % 128) * scale;
        if (!Number.isSafeInteger(n)) throw invalidMemoryEvent();
        if (b < 128) {
          if (count && b === 0) throw invalidMemoryEvent();
          return n;
        }
        scale *= 128;
      }
      throw invalidMemoryEvent();
    },
    bytes(n: number) {
      if (!Number.isSafeInteger(n) || n < 0 || n > bytes.length - i) throw invalidMemoryEvent();
      const part = bytes.subarray(i, i + n);
      i += n;
      return part;
    },
  };
}

function memoryWriterParts(id: string): [string, number] | null {
  const m = MEMORY_WRITER_ID.exec(id);
  if (!m) return null;
  const seq = parseInt(m[2], 36);

  return seq > 0 && seq <= MEMORY_SEQUENCE_MAX && seq.toString(36).padStart(10, '0') === m[2]
    ? [m[1], seq]
    : null;
}

const memoryWriterEventId = (writer: string, seq: number) =>
  'w' + writer + '_' + seq.toString(36).padStart(10, '0');

function memoryPutLegacyId(out: number[], id: string) {
  if (MEMORY_HEX_ID.test(id)) {
    memoryPutInt(out, 0);
    for (const b of memoryUnhex(id)) out.push(b);
  } else {
    memoryPutInt(out, id.length);
    for (let i = 0; i < id.length; i++) out.push(id.charCodeAt(i));
  }
}

function memoryReadLegacyId(reader: ReturnType<typeof memoryReader>) {
  const len = reader.int();
  if (len === 0) return memoryHex(reader.bytes(16));
  if (len > 128) throw invalidMemoryEvent();
  return String.fromCharCode(...reader.bytes(len));
}

// V3: questions [[certIndex,id],...], streams [[writerBase64|null,base,packed],...].
// Row: [sequenceDelta or legacy ID, questionIndex*8+sign*4+mode*2+correct, absTimeDelta].
// Time deltas are relative to the previous event in the stream.
function* decodePackedMemory(value: Record<string, unknown>): Generator<unknown> {
  if (!Array.isArray(value.questions) || !Array.isArray(value.streams)) throw invalidMemoryFormat();
  const questions = value.questions.map((q) => {
    if (
      !Array.isArray(q) ||
      q.length !== 2 ||
      !Number.isInteger(q[0]) ||
      !validMemoryQuestion(MEMORY_CERTS[q[0]], q[1])
    )
      throw invalidMemoryEvent();
    return [MEMORY_CERTS[q[0]], q[1]] as [CertId, string];
  });
  if (new Set(questions.map((q) => q.join(':'))).size !== questions.length)
    throw invalidMemoryEvent();
  for (const stream of value.streams) {
    if (!Array.isArray(stream) || stream.length !== 3 || !validMemoryTime(stream[1]))
      throw invalidMemoryEvent();
    const [encodedWriter, base, packed] = stream;
    let writer = null;
    if (encodedWriter !== null) {
      const bytes = memoryUnbase64(encodedWriter);
      if (bytes.length !== 16) throw invalidMemoryEvent();
      writer = memoryHex(bytes);
    }
    const bytes = memoryUnbase64(packed);
    if (!bytes.length) throw invalidMemoryEvent();
    const reader = memoryReader(bytes);
    let seq = 0,
      at = base;
    while (!reader.done()) {
      let id;
      if (writer !== null) {
        const delta = reader.int();
        seq += delta;
        if (!delta || !Number.isSafeInteger(seq) || seq > MEMORY_SEQUENCE_MAX)
          throw invalidMemoryEvent();
        id = memoryWriterEventId(writer, seq);
      } else id = memoryReadLegacyId(reader);
      const header = reader.int(),
        q = questions[Math.floor(header / 8)],
        flags = header % 8;
      if (!q) throw invalidMemoryEvent();
      const delta = reader.int();
      at += flags & 4 ? -delta : delta;
      if (!validMemoryTime(at)) throw invalidMemoryEvent();
      yield {
        id,
        cert: q[0],
        questionId: q[1],
        at,
        correct: !!(flags & 1),
        mode: flags & 2 ? 'exam' : 'learn',
      };
    }
  }
}

function compactMemoryLedger(ledger: unknown): PackedMemoryLedger {
  const questions: [number, string][] = [],
    questionIndices = new Map<string, number>(),
    streams = new Map<string | null, { e: MemoryEvent; seq: number; q: number }[]>();
  for (const e of validateMemoryLedger(ledger).events) {
    const key = e.cert + ':' + e.questionId;
    if (!questionIndices.has(key)) {
      questionIndices.set(key, questions.length);
      questions.push([MEMORY_CERTS.indexOf(e.cert), e.questionId]);
    }
    const parts = memoryWriterParts(e.id),
      writer = parts ? parts[0] : null;
    if (!streams.has(writer)) streams.set(writer, []);
    streams.get(writer)!.push({ e, seq: parts ? parts[1] : 0, q: questionIndices.get(key)! });
  }
  const packedStreams: PackedMemoryLedger['streams'] = [];
  for (const [writer, rows] of streams) {
    if (writer !== null) rows.sort((a, b) => a.seq - b.seq);
    const base = rows[0].e.at,
      out: number[] = [];
    let at = base,
      seq = 0;
    for (const row of rows) {
      const { e, q } = row;
      if (writer === null) memoryPutLegacyId(out, e.id);
      else {
        memoryPutInt(out, row.seq - seq);
        seq = row.seq;
      }
      const delta = e.at - at;
      memoryPutInt(
        out,
        q * 8 + (delta < 0 ? 4 : 0) + (e.mode === 'exam' ? 2 : 0) + (e.correct ? 1 : 0),
      );
      memoryPutInt(out, Math.abs(delta));
      at = e.at;
    }
    packedStreams.push([
      writer === null ? null : memoryBase64(memoryUnhex(writer)),
      base,
      memoryBase64(out),
    ]);
  }
  return { schema: MEMORY_SCHEMA, version: 3, questions, streams: packedStreams };
}

/* END MEMORY CODEC */
// V2: [certificate, question ID, base timestamp, [[event ID, offset, flags], ...]]
// flags: bit 0 = correct, bit 1 = exam. Offsets are milliseconds from the group base.
function* decodeMemoryEvents(value: unknown): Generator<unknown> {
  if (!isRecord(value) || value.schema !== MEMORY_SCHEMA) throw invalidMemoryFormat();
  if (value.version === 1 && Array.isArray(value.events)) {
    yield* value.events;
    return;
  }
  if (value.version === 3) {
    yield* decodePackedMemory(value);
    return;
  }
  if (value.version !== 2 || !Array.isArray(value.groups)) throw invalidMemoryFormat();
  for (const group of value.groups) {
    if (!Array.isArray(group) || group.length !== 4) throw invalidMemoryEvent();
    const [cert, questionId, base, rows] = group;
    if (
      !validMemoryQuestion(cert, questionId) ||
      !validMemoryTime(base) ||
      !Array.isArray(rows) ||
      !rows.length
    )
      throw invalidMemoryEvent();
    for (const row of rows) {
      if (!Array.isArray(row) || row.length !== 3) throw invalidMemoryEvent();
      const [id, offset, flags] = row;
      if (!Number.isSafeInteger(offset) || !Number.isInteger(flags) || flags < 0 || flags > 3)
        throw invalidMemoryEvent();
      const at = base + offset;
      if (!validMemoryTime(at)) throw invalidMemoryEvent();
      yield {
        id,
        cert,
        questionId,
        at,
        correct: !!(flags & 1),
        mode: flags & 2 ? 'exam' : 'learn',
      };
    }
  }
}

function validateMemoryLedger(value: unknown): MemoryLedger {
  const events = new Map<string, MemoryEvent>();
  for (const e of decodeMemoryEvents(value)) {
    if (
      !isRecord(e) ||
      typeof e.id !== 'string' ||
      !/^[a-zA-Z0-9_-]{1,128}$/.test(e.id) ||
      !validMemoryQuestion(e.cert, e.questionId) ||
      typeof e.correct !== 'boolean' ||
      !validMemoryTime(e.at) ||
      (e.mode !== 'learn' && e.mode !== 'exam')
    )
      throw Error('File có lượt trả lời không hợp lệ.');
    const event: MemoryEvent = {
      id: e.id,
      cert: e.cert as CertId,
      questionId: e.questionId as string,
      correct: e.correct,
      at: e.at,
      mode: e.mode,
    };
    const previous = events.get(event.id);
    if (previous && JSON.stringify(previous) !== JSON.stringify(event))
      throw Error('File có ID lượt trả lời trùng nhưng nội dung khác nhau.');
    events.set(event.id, event);
  }
  return { ...emptyMemoryLedger(), events: [...events.values()] };
}

function mergeMemoryLedgers(local: unknown, incoming: unknown) {
  const before = validateMemoryLedger(local);
  const merged = validateMemoryLedger({
    ...emptyMemoryLedger(),
    events: [...before.events, ...validateMemoryLedger(incoming).events],
  });

  return { ledger: merged, added: merged.events.length - before.events.length };
}

export {
  MEMORY_KEY,
  MEMORY_DAY,
  MEMORY_LABELS,
  memoryFilterValue,
  emptyMemoryLedger,
  validMemoryTime,
  MEMORY_CERTS,
  MEMORY_SEQUENCE_MAX,
  memoryHex,
  memoryWriterEventId,
  compactMemoryLedger,
  validateMemoryLedger,
  mergeMemoryLedgers,
};
