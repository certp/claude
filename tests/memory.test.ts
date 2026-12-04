import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { test, afterEach, vi } from 'vite-plus/test';

import { memoryExportText, memoryImportText } from '#/backup/backup-service.ts';
import { KEY } from '#/core/storage.ts';
import { submitExam } from '#/exam/exam-actions.ts';
import {
  changeExamDeadline,
  checkAnswer,
  changeOrder,
  newRound,
  resetRound,
  retryWrong,
  exitRetry,
} from '#/learn/learn-actions.ts';
import { loadLearn } from '#/learn/learn-session.ts';
import { retryCurrentQuestion } from '#/learn/learning-round.ts';
import {
  readMemoryLedger,
  writeMemoryEvents,
  examMemoryEvents,
  commitMemoryState,
  flushMemoryState,
} from '#/memory/history.ts';
import {
  MEMORY_KEY,
  MEMORY_LABELS,
  MEMORY_DAY,
  emptyMemoryLedger,
  validateMemoryLedger,
  mergeMemoryLedgers,
  compactMemoryLedger,
} from '#/memory/ledger.ts';
import { memoryOverview } from '#/memory/memory-overview.ts';
import { effectiveMemoryFilter, learnPool, memoryFilterOptions } from '#/memory/memory-view.ts';
import {
  buildMemoryIndex,
  memoryStatus,
  memoryDue,
  memoryDueLabel,
  memoryRetention,
  examReadiness,
  memoryMatches,
  blankMemoryStats,
} from '#/memory/statistics.ts';

const T = 1700000000000;

const event = (id, correct, at = T, cert = 'ccaf', questionId = '1', mode = 'learn') => ({
  id,
  correct,
  at,
  cert,
  questionId,
  mode,
});

const ledger = (events) => ({ ...emptyMemoryLedger(), events });

const get = (events) => buildMemoryIndex(ledger(events)).get('ccaf:1') || blankMemoryStats();

afterEach(() => vi.unstubAllGlobals());
class Storage {
  map = new Map();
  fail = false;
  getItem(k) {
    return this.map.get(k) ?? null;
  }
  setItem(k, v) {
    if (this.fail && k === MEMORY_KEY) throw Error('quota');
    this.map.set(k, v);
  }
}

const good = [event('a', true, T), event('b', true, T + 1), event('c', true, T + 2)];
const lapse = [...good, event('d', false, T + 3)];
const recovered = [
  ...lapse,
  event('e', true, T + 4),
  event('f', true, T + 5),
  event('g', true, T + 6),
];
// Compact wire format: preserve every event, including legacy IDs and same-time ordering.
const history = [
  ...recovered,
  event('old_custom-ID', false, T - 100, 'ccdf', '__proto__', 'exam'),
  event('tie_z', true, T + 6, 'ccaf', '1', 'exam'),
  event('tie_a', false, T + 6, 'ccaf', '1', 'learn'),
  event('earlier', true, T - 50, 'ccaf', '1', 'exam'),
];

function packV2(events) {
  const groups = new Map();
  for (const e of events) {
    const key = e.cert + ':' + e.questionId;
    if (!groups.has(key)) groups.set(key, [e.cert, e.questionId, e.at, []]);
    const group = groups.get(key);
    group[3].push([e.id, e.at - group[2], (e.correct ? 1 : 0) | (e.mode === 'exam' ? 2 : 0)]);
  }
  return { schema: emptyMemoryLedger().schema, version: 2, groups: [...groups.values()] };
}

const sortedEvents = (l) => validateMemoryLedger(l).events.sort((a, b) => a.id.localeCompare(b.id));

const many = Array.from({ length: 10000 }, (_, i) =>
  event(
    i.toString(16).padStart(32, '0'),
    i % 3 !== 0,
    T + i * 120000,
    'ccaf',
    String(i % 200),
    i % 5 === 0 ? 'exam' : 'learn',
  ),
);
const savedRound = {
  topic: '',
  memoryFilter: 'all',
  size: 'ALL',
  shuffle: true,
  order: ['3', '1', '2'],
  idx: 1,
  ans: { 3: ['A'], 1: ['B'] },
  checked: { 3: true },
  optionOrders: { 3: [1, 0], 1: [0, 1], 2: [1, 0] },
};

test('classification, filtering, event merging and omitted exam answers', () => {
  assert.equal(memoryStatus(get([]), T), 'new');
  assert.equal(memoryStatus(get([event('a', false)]), T), 'wrong');
  assert.equal(memoryStatus(get(good), T + 2), 'learning');
  assert.equal(get(good).dueAt, T + 10 * 60_000);
  assert.equal(memoryMatches(get(lapse), 'weak', T + 3), true);
  assert.equal(memoryMatches(get(recovered), 'weak', T + 6), true);
  assert.equal(memoryMatches(get(recovered), 'ever-wrong', T + 6), true);
  assert.equal(memoryMatches(get([]), 'new', T), true);
  assert.equal(get(recovered).right, 6);
  assert.equal(get(recovered).wrong, 1);
  assert.equal(get(recovered).streak, 3);
  assert.equal(get(recovered).lastWrongAt, T + 3);
  assert.deepEqual(
    get([...recovered].reverse()),
    get(recovered),
    'import order must not change classification',
  );
  const mixed = [...good, event('x', false, T, 'ccao'), event('y', false, T, 'ccaf', '2', 'exam')];
  const idx = buildMemoryIndex(ledger(mixed));
  assert.equal(idx.get('ccaf:1').right, 3);
  assert.equal(idx.get('ccao:1').wrong, 1);
  assert.equal(idx.get('ccaf:2').wrong, 1);
  const merge = mergeMemoryLedgers(ledger(good), ledger([...good, event('d', false, T + 3)]));
  assert.equal(merge.added, 1);
  assert.equal(mergeMemoryLedgers(merge.ledger, merge.ledger).added, 0);
  assert.throws(
    () => mergeMemoryLedgers(ledger(good), ledger([event('a', false)])),
    /memory\.duplicateEvent/,
  );
  for (const bad of [
    null,
    {},
    { ...ledger([]), version: 4 },
    ledger([{ ...event('a', true), correct: 'true' }]),
    ledger([event('a', true, T, 'invalid')]),
    ledger([event('a', true, -1)]),
  ])
    assert.throws(() => validateMemoryLedger(bad));
  const questions = { 1: { a: ['a', 'c'] }, 2: { a: ['b'] }, 3: { a: ['a'] }, 4: { a: ['a'] } };
  let next = 0;
  const exam = examMemoryEvents(
    'ccaf',
    ['1', '2', '3', '4'],
    { 1: ['c', 'a'], 2: ['a'], 3: [] },
    questions,
    T,
    () => 'exam' + ++next,
  );
  assert.deepEqual(
    exam.map((e) => [e.questionId, e.correct, e.mode]),
    [
      ['1', true, 'exam'],
      ['2', false, 'exam'],
    ],
  );
});

test('V1/V2 compatibility, V3 roundtrip and compression', () => {
  const packed = compactMemoryLedger(ledger(history)),
    v2 = packV2(history);
  assert.equal(packed.version, 3);
  assert.equal(packed.questions.length, 2);
  assert.equal(packed.streams.length, 1);
  assert.equal(Object.hasOwn(packed, 'events'), false);
  assert.equal(v2.groups.length, 2);
  assert.deepEqual(v2.groups[0][3][0], ['a', 0, 1]);
  assert.deepEqual(sortedEvents(packed), sortedEvents(ledger(history)));
  assert.deepEqual(
    buildMemoryIndex(validateMemoryLedger(packed)),
    buildMemoryIndex(ledger(history)),
  );
  assert.equal(mergeMemoryLedgers(packed, ledger(history)).added, 0);
  assert.equal(mergeMemoryLedgers(ledger(history), packed).added, 0);
  assert.equal(
    mergeMemoryLedgers(
      packed,
      compactMemoryLedger(ledger([...history, event('new-device', true, T + 7)])),
    ).added,
    1,
  );
  assert.throws(
    () => mergeMemoryLedgers(packed, compactMemoryLedger(ledger([event('a', false, T)]))),
    /memory\.duplicateEvent/,
  );

  const malformed = (rows) => ({
    schema: packed.schema,
    version: 2,
    groups: [['ccaf', '1', T, rows]],
  });

  for (const bad of [
    malformed([]),
    malformed([['x', 0, 4]]),
    malformed([['x', 0, '1']]),
    malformed([['x', 0.5, 1]]),
    malformed([['x', -T, 0]]),
    malformed([['x', 0, 1, 0]]),
    malformed([['bad id', 0, 1]]),
    malformed([
      ['x', 0, 1],
      ['x', 1, 1],
    ]),
    { ...v2, groups: [['invalid', '1', T, [['x', 0, 1]]]] },
    { ...v2, groups: [['ccaf', '1', Infinity, [['x', 0, 1]]]] },
  ])
    assert.throws(() => validateMemoryLedger(bad));
  const legacyStorage = new Storage();
  const legacyRaw = JSON.stringify(ledger(history));
  legacyStorage.setItem(MEMORY_KEY, legacyRaw);
  legacyStorage.fail = true;
  assert.deepEqual(sortedEvents(readMemoryLedger(legacyStorage)), sortedEvents(ledger(history)));
  assert.equal(
    legacyStorage.getItem(MEMORY_KEY),
    legacyRaw,
    'failed migration must leave original V1 untouched',
  );
  legacyStorage.fail = false;
  assert.deepEqual(sortedEvents(readMemoryLedger(legacyStorage)), sortedEvents(ledger(history)));
  assert.equal(JSON.parse(legacyStorage.getItem(MEMORY_KEY)).version, 3);
  const migratedRaw = legacyStorage.getItem(MEMORY_KEY);
  readMemoryLedger(legacyStorage);
  assert.equal(legacyStorage.getItem(MEMORY_KEY), migratedRaw, 'repeated migration is a no-op');
  assert.equal(writeMemoryEvents(history, legacyStorage), 0);
  assert.equal(
    legacyStorage.getItem(MEMORY_KEY),
    migratedRaw,
    'reimport legacy must not duplicate',
  );
  const pendingKey = 'legacy-pending';
  legacyStorage.setItem(
    pendingKey,
    JSON.stringify({ memoryPending: [history[0], event('pending-new', false, T + 9)] }),
  );
  flushMemoryState(pendingKey, JSON.parse(legacyStorage.getItem(pendingKey)), legacyStorage);
  assert.equal(readMemoryLedger(legacyStorage).events.length, history.length + 1);
  const invalidStorage = new Storage();
  invalidStorage.setItem(MEMORY_KEY, '{"schema":"claude-cert-practice-memory","version":99}');
  assert.throws(() => readMemoryLedger(invalidStorage));
  assert.throws(() => writeMemoryEvents([event('x', true)], invalidStorage));
  assert.equal(JSON.parse(invalidStorage.getItem(MEMORY_KEY)).version, 99);
  const oldSize = JSON.stringify(ledger(many)).length,
    newSize = JSON.stringify(compactMemoryLedger(ledger(many))).length;
  assert.ok(
    newSize < oldSize * 0.55,
    'compact storage must be at least 45% smaller on a representative sample',
  );
});

test('V3 writer IDs, time boundaries, malformed binary and compression', () => {
  // V3 preserves sparse sequences, old IDs, clock rollback and exact milliseconds.
  const packed = compactMemoryLedger(ledger(history));
  const writer = '0123456789abcdef0123456789abcdef';

  const wid = (n, w = writer) => 'w' + w + '_' + n.toString(36).padStart(10, '0');

  const allVersions = [
    ...history,
    event('ABCDEF0123456789ABCDEF0123456789', true, T),
    event('0123456789abcdef0123456789abcdef', false, T),
    event(wid(1), true, T, 'ccaf', '1', 'learn'),
    event(wid(3), false, T - 9, 'ccaf', '1', 'exam'),
    event(wid(100000), true, 8640000000000000, 'ccao', '2', 'exam'),
    event(wid(100001), false, 1, 'ccao', '2', 'learn'),
    event(wid(36 ** 10 - 1), true, T, 'ccdf', 'old-question', 'learn'),
    event(wid(1, 'f'.repeat(32)), true, T, 'ccaf', '1', 'exam'),
  ];
  const professional = event('professional-event', true, T, 'ccap', 'ccarp-q001', 'learn');
  const professionalPacked = compactMemoryLedger(ledger([professional]));
  assert.deepEqual(professionalPacked.questions, [[3, 'ccarp-q001']]);
  assert.deepEqual(sortedEvents(professionalPacked), sortedEvents(ledger([professional])));
  const mixedPacked = compactMemoryLedger(ledger(allVersions));
  assert.equal(mixedPacked.streams.length, 3);
  assert.deepEqual(sortedEvents(mixedPacked), sortedEvents(ledger(allVersions)));
  assert.deepEqual(
    buildMemoryIndex(validateMemoryLedger(mixedPacked)),
    buildMemoryIndex(ledger(allVersions)),
  );
  for (const old of [ledger(allVersions), packV2(allVersions)]) {
    assert.equal(mergeMemoryLedgers(mixedPacked, old).added, 0);
    assert.equal(mergeMemoryLedgers(old, mixedPacked).added, 0);
    const s = new Storage();
    s.setItem(MEMORY_KEY, JSON.stringify(old));
    s.fail = true;
    assert.deepEqual(sortedEvents(readMemoryLedger(s)), sortedEvents(old));
    assert.equal(JSON.parse(s.getItem(MEMORY_KEY)).version, old.version);
    s.fail = false;
    readMemoryLedger(s);
    assert.equal(JSON.parse(s.getItem(MEMORY_KEY)).version, 3);
    assert.equal(writeMemoryEvents(allVersions, s), 0);
  }
  const subset = compactMemoryLedger(ledger(allVersions.slice(0, -1)));
  assert.equal(mergeMemoryLedgers(subset, mixedPacked).added, 1);
  assert.equal(mergeMemoryLedgers(mixedPacked, subset).added, 0);
  assert.throws(
    () => mergeMemoryLedgers(mixedPacked, compactMemoryLedger(ledger([event(wid(1), false, T)]))),
    /memory\.duplicateEvent/,
  );

  const binary = (...bytes) => btoa(String.fromCharCode(...bytes));

  const badStream = (data, w = null, base = T) => ({
    schema: packed.schema,
    version: 3,
    questions: [[0, '1']],
    streams: [[w, base, data]],
  });

  for (const bad of [
    badStream('!'),
    badStream('AB=='),
    badStream(''),
    badStream(binary(128)),
    badStream(binary(128, 0)),
    badStream(binary(129, 129, 129, 129, 129, 129, 129, 129, 1)),
    badStream(binary(1, 65, 8, 0)),
    badStream(binary(1, 65, 0)),
    badStream(binary(129, 1)),
    badStream(binary(1, 65, 4, 1), null, 1),
    badStream(binary(0, 0, 0), btoa('0123456789abcdef')),
    badStream(binary(1, 0, 0), 'AAAA'),
    { ...packed, questions: [[4, '1']] },
    {
      ...packed,
      questions: [
        [0, '1'],
        [0, '1'],
      ],
    },
  ])
    assert.throws(() => validateMemoryLedger(bad));
  const migrationPending = new Storage();
  migrationPending.setItem(MEMORY_KEY, JSON.stringify(packV2(allVersions)));
  const journal = { memoryPending: [allVersions[0], event('pending-v2', true, T)] };
  migrationPending.setItem('pending', JSON.stringify(journal));
  flushMemoryState('pending', journal, migrationPending);
  flushMemoryState('pending', journal, migrationPending);
  assert.equal(readMemoryLedger(migrationPending).events.length, allVersions.length + 1);
  const sampleNew = Array.from({ length: 10000 }, (_, i) =>
    event(
      wid(
        (i % 100) + 1,
        Math.floor(i / 100)
          .toString(16)
          .padStart(32, '0'),
      ),
      i % 3 !== 0,
      T + i * 120000,
      'ccaf',
      String(i % 200),
      i % 5 === 0 ? 'exam' : 'learn',
    ),
  );
  const size2 = JSON.stringify(packV2(many)).length;
  const size3Old = JSON.stringify(compactMemoryLedger(ledger(many))).length,
    size3New = JSON.stringify(compactMemoryLedger(ledger(sampleNew))).length;
  assert.ok(size3Old < size2 * 0.65, 'legacy packing must save at least 35% vs V2');
  assert.ok(size3New < size2 * 0.23, 'writer packing must save at least 77% vs V2');
  assert.deepEqual(
    sortedEvents(compactMemoryLedger(ledger(sampleNew))),
    sortedEvents(ledger(sampleNew)),
  );
});

test('idempotent storage journal and quota recovery', () => {
  const storage = new Storage();
  const key = 'ccprac.v1.ccaf.learn';
  let result = commitMemoryState(key, { checked: { 1: true } }, [event('learn1', true)], storage);
  assert.equal(result.pending, false);
  assert.equal(readMemoryLedger(storage).events.length, 1);
  assert.equal(JSON.parse(storage.getItem(MEMORY_KEY)).version, 3);
  assert.equal(writeMemoryEvents([event('learn1', true)], storage), 0);
  storage.fail = true;
  result = commitMemoryState(
    key,
    { checked: { 1: true, 2: true } },
    [event('learn2', false, T, 'ccaf', '2')],
    storage,
  );
  assert.equal(result.pending, true);
  assert.equal(JSON.parse(storage.getItem(key)).memoryPending.length, 1);
  storage.fail = false;
  const saved = JSON.parse(storage.getItem(key));
  const clean = flushMemoryState(key, saved, storage);
  assert.equal(Object.hasOwn(clean, 'memoryPending'), false);
  assert.equal(Object.hasOwn(saved, 'memoryPending'), true);
  assert.equal(readMemoryLedger(storage).events.length, 2);
  flushMemoryState(key, saved, storage);
  assert.equal(
    readMemoryLedger(storage).events.length,
    2,
    'reload after journal write must not duplicate events',
  );
  const blank = commitMemoryState('exam', { phase: 'result' }, [], storage);
  assert.equal(blank.pending, false);
  assert.equal(Object.hasOwn(blank.state, 'memoryPending'), false);
  assert.equal(readMemoryLedger(storage).events.length, 2);
  assert.throws(() => writeMemoryEvents([event('learn1', false)], storage));
  assert.equal(readMemoryLedger(storage).events.length, 2, 'conflict must not alter local ledger');
  const homePage = readFileSync(
    new URL('../src/features/home/HomePage.tsx', import.meta.url),
    'utf8',
  );
  assert.doesNotMatch(homePage, /ans:\{\}|checked:\{\}|LS\.set/);
});

test('learning and exam actions record each answer exactly once', () => {
  // Execute production domain transitions directly; browser coverage verifies
  // confirmation, event handlers and duplicate submissions in React.
  vi.stubGlobal('localStorage', new Storage());
  const bank = {
    cert: 'ccaf',
    byId: { 1: { m: 1, a: ['a'] }, 2: { m: 1, a: ['b'] }, 3: { m: 2, a: ['a', 'c'] } },
  };
  let learned = { order: ['1', '2', '3'], idx: 0, ans: { 1: ['a'] }, checked: {} };
  learned = checkAnswer(bank, learned, true);
  assert.equal(
    checkAnswer(bank, learned),
    null,
    'double click / restored checked round must not count again',
  );
  assert.equal(learned.checked['1'], true);
  assert.equal(readMemoryLedger().events.length, 1);
  assert.equal(
    checkAnswer(bank, { order: ['1'], idx: 0, ans: { 1: ['a'] }, checked: {} }, true, true),
    null,
  );
  assert.equal(readMemoryLedger().events.length, 1);
  assert.ok(checkAnswer(bank, { order: ['1'], idx: 0, ans: { 1: ['b'] }, checked: {} }, false));
  assert.equal(readMemoryLedger().events.length, 2, 'retry may count again');
  const examState = { phase: 'run', ids: ['1', '2', '3'], ans: { 1: ['a'], 3: ['a'] }, start: T };
  const submitted = submitExam(bank, examState, { 1: true, 2: false, 3: false });
  assert.equal(submitted.phase, 'result');
  assert.equal(submitted.correct, 1);
  assert.equal(submitExam(bank, submitted, {}), null);
  const recorded = readMemoryLedger().events;
  assert.equal(recorded.length, 4, 'only answered items recorded once');
  assert.equal(new Set(recorded.map((e) => e.id)).size, 4);
  assert.ok(recorded.every((e) => /^w[0-9a-f]{32}_[0-9a-z]{10}$/.test(e.id)));
  assert.equal(new Set(recorded.map((e) => e.id.slice(0, 33))).size, 1);
  assert.deepEqual(
    recorded.filter((e) => e.mode === 'exam').map((e) => [e.questionId, e.correct]),
    [
      ['1', true],
      ['3', false],
    ],
  );
});

test('saved learning round survives bank changes and retries', () => {
  vi.stubGlobal('localStorage', new Storage());
  const sessionBank = {
    cert: 'ccaf',
    byId: Object.fromEntries(
      ['1', '2', '3', '4'].map((id) => [id, { id, topic: 'd1', o: [{}, {}] }]),
    ),
  };
  sessionBank.qs = Object.values(sessionBank.byId);
  localStorage.setItem(KEY('ccaf', 'learn'), JSON.stringify(savedRound));
  assert.deepEqual(loadLearn(sessionBank), savedRound, 'bank growth must not reset a round');
  assert.deepEqual(loadLearn(sessionBank), savedRound, 'reopening retains order and selections');
  const retryRound = {
    ...savedRound,
    retry: true,
    order: ['1'],
    fullOrder: ['3', '1', '2'],
    idx: 0,
  };
  localStorage.setItem(KEY('ccaf', 'learn'), JSON.stringify(retryRound));
  assert.deepEqual(loadLearn(sessionBank), retryRound);
  const { '3': _removed, ...remaining } = sessionBank.byId;
  sessionBank.byId = remaining;
  sessionBank.qs = Object.values(sessionBank.byId);
  const pruned = loadLearn(sessionBank);
  assert.deepEqual(pruned.order, ['1']);
  assert.deepEqual(pruned.fullOrder, ['1', '2']);
  assert.deepEqual(pruned.ans, { 1: ['B'] });
  const emptyRound = {
    ...savedRound,
    memoryFilter: 'weak',
    order: [],
    idx: 0,
    ans: {},
    checked: {},
  };
  localStorage.setItem(KEY('ccaf', 'learn'), JSON.stringify(emptyRound));
  assert.deepEqual(loadLearn(sessionBank), emptyRound, 'empty filtered round stays empty');
});

test('legacy size-limited rounds resume but new learning orders use the full matching pool', () => {
  vi.stubGlobal('localStorage', new Storage());
  const bank = {
    cert: 'ccaf',
    qs: Array.from({ length: 25 }, (_, index) => ({
      id: String(index + 1),
      topic: 'd1',
      o: [{}, {}],
    })),
  };
  bank.byId = Object.fromEntries(bank.qs.map((question) => [question.id, question]));
  const legacy = {
    ...savedRound,
    size: '10',
    shuffle: false,
    order: bank.qs.slice(0, 10).map((question) => question.id),
    optionOrders: null,
  };
  localStorage.setItem(KEY('ccaf', 'learn'), JSON.stringify(legacy));
  assert.deepEqual(loadLearn(bank), legacy);
  for (const round of [
    changeOrder(bank, legacy, false, true),
    newRound(bank, legacy, 'all'),
    resetRound(bank, legacy),
  ]) {
    assert.equal(round.order.length, bank.qs.length);
    assert.equal(Object.hasOwn(round, 'size'), false);
  }
});

test('retry constructs new answer records and preserves the original round', () => {
  const original = structuredClone(savedRound);
  const retry = retryWrong(original, { 3: false });
  assert.deepEqual(original, savedRound);
  assert.deepEqual(retry.ans, { 1: ['B'] });
  assert.deepEqual(retry.checked, {});
  assert.equal(Object.hasOwn(retry.ans, '3'), false);
  assert.equal(Object.hasOwn(retry.checked, '3'), false);
  const resumed = exitRetry(retry);
  assert.deepEqual(resumed.order, savedRound.order);
  assert.equal(Object.hasOwn(resumed, 'fullOrder'), false);
  assert.deepEqual(retry.fullOrder, savedRound.order);
});

test('backup roundtrip, conflicts, invalid data and transactional rollback', () => {
  const transferStorage = new Storage();
  const transfer = {
    memoryImportText: (text, policy) => memoryImportText(text, policy, transferStorage),
    memoryExportText: () => memoryExportText(transferStorage),
  };
  const text1 = JSON.stringify(ledger(history)),
    text2 = JSON.stringify(packV2(history));
  assert.deepEqual(transfer.memoryImportText(' \n' + text1 + '\n '), {
    added: history.length,
    existing: 0,
  });
  assert.deepEqual(transfer.memoryImportText(text2), { added: 0, existing: history.length });
  const exported = transfer.memoryExportText();
  assert.equal(exported.count, history.length);
  assert.equal(JSON.parse(exported.text).version, 1);
  assert.equal(JSON.parse(exported.text).memory.version, 3);
  assert.deepEqual(transfer.memoryImportText(exported.text), {
    full: true,
    added: 0,
    existing: history.length,
    restored: 0,
    kept: 0,
  });
  for (const bad of ['', 'bad JSON', '{}', ' '.repeat(10 * 1024 * 1024) + '{}'])
    assert.throws(() => transfer.memoryImportText(bad));
  assert.equal(transfer.memoryExportText().text, exported.text);
  // Full backup includes each certificate's current round and settings.
  const srcStore = new Storage();
  const srcTransfer = { memoryExportText: () => memoryExportText(srcStore) };
  const examRound = {
    phase: 'run',
    domains: ['d1'],
    size: '10',
    ids: ['1', '2'],
    ans: { 1: ['a'] },
    idx: 1,
    start: T,
    optionOrders: { 1: [1, 0], 2: [0, 1] },
  };
  const resultRound = { ...examRound, phase: 'result', end: T + 10, correct: 1, wrong: ['2'] };
  const learnRound = { ...savedRound, ans: { 3: ['a'], 1: ['b'] }, examDeadline: T + MEMORY_DAY };
  srcStore.setItem(
    KEY('ccaf', 'learn'),
    JSON.stringify({
      ...learnRound,
      memoryPending: [event('pending-backup', true, T, 'ccaf', '3')],
    }),
  );
  srcStore.setItem(KEY('ccao', 'exam'), JSON.stringify(examRound));
  srcStore.setItem(KEY('ccdf', 'exam'), JSON.stringify(resultRound));
  srcStore.setItem('ccprac.v1.lang', JSON.stringify('vi'));
  srcStore.setItem('ccprac.v1.uiLang', JSON.stringify('en'));
  const full = srcTransfer.memoryExportText(),
    fullValue = JSON.parse(full.text);
  assert.equal(full.count, 1);
  assert.equal(fullValue.memory.version, 3);
  assert.deepEqual(fullValue.sessions.ccaf.learn, learnRound);
  assert.deepEqual(fullValue.sessions.ccao.exam, examRound);
  assert.deepEqual(fullValue.sessions.ccdf.exam, resultRound);
  assert.deepEqual(fullValue.settings, { lang: 'vi', uiLang: 'en' });
  assert.ok(
    JSON.parse(srcStore.getItem(KEY('ccaf', 'learn'))).memoryPending,
    'export must not mutate pending journal',
  );
  const dest = new Storage();
  dest.removeItem = (k) => dest.map.delete(k);
  const dst = {
    memoryImportText: (text, policy, storage = dest) => memoryImportText(text, policy, storage),
  };
  const localRound = { ...learnRound, idx: 0 };
  dest.setItem(KEY('ccaf', 'learn'), JSON.stringify(localRound));
  dest.setItem('ccprac.v1.lang', JSON.stringify('en'));
  dest.setItem('ccprac.v1.uiLang', JSON.stringify('vi'));
  assert.deepEqual(dst.memoryImportText(full.text), {
    full: true,
    added: 1,
    existing: 0,
    restored: 2,
    kept: 3,
  });
  assert.deepEqual(JSON.parse(dest.getItem(KEY('ccaf', 'learn'))), localRound);
  assert.equal(JSON.parse(dest.getItem('ccprac.v1.lang')), 'en');
  assert.equal(JSON.parse(dest.getItem('ccprac.v1.uiLang')), 'vi');
  assert.deepEqual(JSON.parse(dest.getItem(KEY('ccao', 'exam'))), examRound);
  assert.deepEqual(dst.memoryImportText(full.text, 'restore'), {
    full: true,
    added: 0,
    existing: 1,
    restored: 3,
    kept: 0,
  });
  assert.deepEqual(JSON.parse(dest.getItem(KEY('ccaf', 'learn'))), learnRound);
  assert.equal(JSON.parse(dest.getItem('ccprac.v1.lang')), 'vi');
  assert.equal(JSON.parse(dest.getItem('ccprac.v1.uiLang')), 'en');
  assert.deepEqual(dst.memoryImportText(full.text, 'restore'), {
    full: true,
    added: 0,
    existing: 1,
    restored: 0,
    kept: 0,
  });
  srcStore.setItem('ccprac.v1.lang', JSON.stringify('bilingual'));
  const bilingual = srcTransfer.memoryExportText();
  assert.equal(JSON.parse(bilingual.text).settings.lang, 'bilingual');
  dst.memoryImportText(bilingual.text, 'restore');
  assert.equal(JSON.parse(dest.getItem('ccprac.v1.lang')), 'bilingual');
  const beforeImport = JSON.stringify([...dest.map]);
  for (const invalid of [
    { ...fullValue, version: 2 },
    { ...fullValue, sessions: { evil: { learn: learnRound } } },
    { ...fullValue, settings: { lang: 'xx' } },
    { ...fullValue, settings: { uiLang: 'both' } },
    { ...fullValue, sessions: { ccaf: { learn: { ...learnRound, examDeadline: -1 } } } },
    { ...fullValue, sessions: { ccaf: { learn: { ...learnRound, idx: 99 } } } },
    { ...fullValue, sessions: { ccaf: { learn: { ...learnRound, optionOrders: { 1: [0, 9] } } } } },
  ]) {
    assert.throws(() => dst.memoryImportText(JSON.stringify(invalid), 'restore'));
    assert.equal(JSON.stringify([...dest.map]), beforeImport);
  }
  const failDest = new Storage();
  failDest.removeItem = (k) => failDest.map.delete(k);
  failDest.setItem(KEY('ccaf', 'learn'), JSON.stringify(localRound));
  failDest.fail = true;
  assert.throws(() => dst.memoryImportText(full.text, 'restore', failDest), /backup\.saveFailed/);
  assert.deepEqual(JSON.parse(failDest.getItem(KEY('ccaf', 'learn'))), localRound);
  assert.equal(failDest.getItem(KEY('ccao', 'exam')), null);
  assert.equal(failDest.getItem(KEY('ccdf', 'exam')), null);
  assert.equal(failDest.getItem('ccprac.v1.lang'), null);
  assert.equal(failDest.getItem('ccprac.v1.uiLang'), null);
});

test('memory filter counts agree with the reference predicate and all skips storage reads', () => {
  const now = T + 8 * MEMORY_DAY;
  const bank = {
    cert: 'ccaf',
    qs: ['1', '2', '3', '4'].map((id, i) => ({ id, topic: i === 3 ? 'd2' : 'd1' })),
  };
  const index = buildMemoryIndex(
    ledger([
      ...good,
      event('wrong1', false, T, 'ccaf', '2'),
      event('wrong2', false, T + 1, 'ccaf', '2'),
      event('learning', true, now - 1, 'ccaf', '4'),
    ]),
  );
  for (const topic of [undefined, 'd1', 'd2', 'missing']) {
    const ids = bank.qs.filter((q) => !topic || q.topic === topic).map((q) => q.id);
    for (const deadline of [undefined, now + MEMORY_DAY]) {
      const expected = Object.entries(MEMORY_LABELS)
        .filter(([value]) => value !== 'exam-risk' || deadline !== undefined)
        .map(([value, label]) => {
          const count = ids.filter((id) =>
            memoryMatches(index.get('ccaf:' + id) || blankMemoryStats(), value, now, deadline),
          ).length;

          return { value, count, label };
        });
      assert.deepEqual(memoryFilterOptions(index, bank, now, topic, deadline), expected);
    }
  }
  assert.deepEqual(
    memoryFilterOptions(index, bank, now, ['d1', 'd2']),
    memoryFilterOptions(index, bank, now),
  );
  const getItem = vi.fn(() => {
    throw Error('unexpected storage read');
  });
  vi.stubGlobal('localStorage', { getItem });
  assert.deepEqual(learnPool(bank, 'd1', 'all'), ['1', '2', '3']);
  assert.equal(getItem.mock.calls.length, 0);
});

test('short spaced reviews require elapsed time and recover from lapses', () => {
  const minute = 60_000;
  const first = event('first', true, T);
  const early = event('early', true, T + 9 * minute);
  const second = event('second', true, T + 10 * minute);
  const third = event('third', true, T + 40 * minute, 'ccaf', '1', 'exam');
  const spaced = [first, early, second, third];
  assert.equal(memoryDue(get([]), T), false);
  assert.equal(memoryDue(get([first]), T + 10 * minute - 1), false);
  assert.equal(memoryDue(get([first]), T + 10 * minute), true);
  assert.deepEqual(memoryDueLabel(get([first]), T), { key: 'memory.reviewMinutes', count: 10 });
  assert.deepEqual(memoryDueLabel(get([first]), T + 10 * minute), { key: 'memory.due' });
  assert.equal(get([first, early]).dueAt, T + 10 * minute);
  assert.equal(get([first, early]).stage, 0);
  assert.equal(get([first, early, second]).dueAt, T + 40 * minute);
  assert.equal(memoryStatus(get(spaced), T + 40 * minute), 'good');
  assert.equal(memoryStatus(get(spaced), T + 130 * minute - 1), 'good');
  assert.equal(memoryStatus(get(spaced), T + 130 * minute), 'good');
  assert.equal(memoryStatus(get(spaced), T + 171 * minute), 'stale');
  assert.equal(memoryMatches(get(spaced), 'due', T + 130 * minute), true);
  const wrongAt = T + 130 * minute;
  const wrong = event('wrong', false, wrongAt);
  const lapsed = [...spaced, wrong];
  assert.equal(memoryStatus(get(lapsed), wrongAt), 'forgotten');
  assert.equal(get(lapsed).dueAt, wrongAt + 5 * minute);
  assert.equal(get([...lapsed, event('retry', true, wrongAt + 1)]).stage, -1);
  assert.equal(memoryStatus(get([wrong, event('retry', true, wrongAt + 1)]), wrongAt + 1), 'wrong');
  const relearned = [
    ...lapsed,
    event('retry-due', true, wrongAt + 5 * minute),
    event('retry-2', true, wrongAt + 15 * minute),
    event('retry-3', true, wrongAt + 45 * minute),
  ];
  assert.equal(memoryStatus(get(relearned), wrongAt + 45 * minute), 'good');
  assert.deepEqual(get([...relearned].reverse()), get(relearned));
  const long = [...spaced];
  let at = get(long).dueAt;
  for (const [i, hours] of [3, 6, 6].entries()) {
    long.push(event('later-' + i, true, at));
    assert.equal(get(long).dueAt, at + hours * 60 * minute);
    at = get(long).dueAt;
  }
});

test('due review queue prioritizes oldest deadline and excludes unseen or early questions', () => {
  const now = T + 60 * 60_000;
  vi.spyOn(Date, 'now').mockReturnValue(now);
  const storage = new Storage();
  vi.stubGlobal('localStorage', storage);
  const bank = {
    cert: 'ccaf',
    qs: ['1', '2', '3', '4', '5'].map((id) => ({ id, topic: id === '5' ? 'd2' : 'd1' })),
  };
  writeMemoryEvents([
    event('newer', false, now - 15 * 60_000, 'ccaf', '1'),
    event('older', true, T, 'ccaf', '2'),
    event('early', true, now - 1, 'ccaf', '3'),
    event('other-domain', false, T, 'ccaf', '5'),
  ]);
  assert.deepEqual(learnPool(bank, 'd1', 'due'), ['2', '1']);
  assert.deepEqual(learnPool(bank, 'd1', 'focus'), ['1', '4', '2']);
  assert.deepEqual(learnPool(bank, 'd2', 'focus'), ['5']);
  assert.deepEqual(learnPool(bank, 'd2', 'due'), ['5']);
  const index = buildMemoryIndex(readMemoryLedger());
  assert.equal(
    memoryFilterOptions(index, bank, now, 'd1').find((option) => option.value === 'due').count,
    2,
  );
  assert.equal(
    memoryFilterOptions(index, bank, now, 'd1').find((option) => option.value === 'focus').count,
    3,
  );
});

test('exam readiness changes with the deadline without rewriting history', () => {
  const minute = 60_000;
  const stats = get([
    event('first', true, T),
    event('second', true, T + 10 * minute),
    event('third', true, T + 40 * minute),
  ]);
  const now = T + 40 * minute;
  assert.equal(memoryStatus(stats, now), 'good');
  assert.equal(examReadiness(stats, now, now + 60 * minute), 'ready');
  assert.equal(examReadiness(stats, now, now + 3 * MEMORY_DAY), 'review');
  assert.equal(examReadiness(stats, now, stats.dueAt), 'ready');
  assert.equal(examReadiness(stats, now, now), null);
  assert.equal(examReadiness(stats, now), null);
  assert.equal(examReadiness(blankMemoryStats(), now, now + minute), 'unseen');
  assert.equal(memoryMatches(stats, 'exam-risk', now, now + 3 * MEMORY_DAY), true);
  assert.equal(memoryMatches(stats, 'exam-risk', now, now + 60 * minute), false);
  assert.equal(memoryMatches(stats, 'focus', now, now + 3 * MEMORY_DAY), false);
  const weak = get([event('wrong', false, now)]);
  assert.equal(memoryMatches(weak, 'focus', now, now + 60 * minute), false);
  const learning = get([event('first', true, now - 6 * minute)]);
  assert.equal(memoryMatches(learning, 'focus', now, now + 60 * minute), true);
  assert.equal(memoryMatches(learning, 'focus', now, now + 3 * MEMORY_DAY), false);
});

test('missing or expired exam deadlines fall back to focus without resetting saved progress', () => {
  vi.spyOn(Date, 'now').mockReturnValue(T);
  vi.stubGlobal('localStorage', new Storage());
  const bank = {
    cert: 'ccaf',
    byId: Object.fromEntries(['1', '2', '3'].map((id) => [id, { id, topic: 'd1', o: [{}, {}] }])),
  };
  bank.qs = Object.values(bank.byId);
  const round = {
    ...savedRound,
    memoryFilter: 'exam-risk',
    examDeadline: T + MEMORY_DAY,
    shuffle: false,
  };
  assert.equal(effectiveMemoryFilter('exam-risk', round.examDeadline, T), 'exam-risk');
  assert.equal(effectiveMemoryFilter('exam-risk', T, T), 'focus');
  assert.equal(effectiveMemoryFilter('weak', undefined, T), 'weak');
  const cleared = changeExamDeadline(round, undefined, T);
  assert.deepEqual(cleared, { ...round, examDeadline: undefined, memoryFilter: 'focus' });
  const expired = { ...round, examDeadline: T };
  localStorage.setItem(KEY('ccaf', 'learn'), JSON.stringify(expired));
  assert.deepEqual(loadLearn(bank), { ...expired, memoryFilter: 'focus' });
  assert.deepEqual(learnPool(bank, '', 'exam-risk'), learnPool(bank, '', 'focus'));
  const next = newRound(bank, expired);
  assert.equal(next.memoryFilter, 'focus');
  assert.deepEqual(next.order, ['1', '2', '3']);
  assert.deepEqual(next.checked, {});
});

test('multi-select learning pool combines domains and memory filters without duplicates', () => {
  vi.stubGlobal('localStorage', new Storage());
  const bank = {
    cert: 'ccaf',
    qs: [
      { id: '1', topic: 'd1' },
      { id: '2', topic: 'd2' },
      { id: '3', topic: 'd3' },
    ],
  };
  localStorage.setItem(MEMORY_KEY, JSON.stringify(ledger([event('a', false), event('b', false)])));
  assert.deepEqual(learnPool(bank, ['d1', 'd2'], ['new', 'wrong', 'weak']), ['1', '2']);
  assert.deepEqual(learnPool(bank, ['d2'], ['wrong']), []);
  assert.deepEqual(learnPool(bank, [], []), ['1', '2', '3']);
});

test('expired deadline normalizes multiple memory filters without losing other selections', () => {
  const round = { ...savedRound, memoryFilters: ['exam-risk', 'wrong', 'focus'], examDeadline: T };
  const expired = changeExamDeadline(round, T, T);
  assert.deepEqual(expired.memoryFilters, ['focus', 'wrong']);
  assert.deepEqual(expired.order, round.order);
  assert.deepEqual(expired.ans, round.ans);
});

test('certificate memory overview partitions questions and separates projected readiness', () => {
  const minute = 60_000;
  const now = T + 40 * minute;
  const bank = {
    cert: 'ccaf',
    qs: [
      { id: '1', topic: 'd1' },
      { id: '2', topic: 'd1' },
      { id: '3', topic: 'd2' },
      { id: '4', topic: 'd2' },
    ],
  };
  const index = buildMemoryIndex(
    ledger([
      event('first', true, T),
      event('second', true, T + 10 * minute),
      event('third', true, now),
      event('wrong', false, now, 'ccaf', '2'),
      event('learning', true, now, 'ccaf', '3'),
      event('foreign', true, now, 'ccao', '4'),
      event('removed', true, now, 'ccaf', 'removed'),
    ]),
  );
  const close = memoryOverview(index, bank, now, now + 60 * minute);
  assert.deepEqual(close.levels, { new: 1, weak: 1, learning: 1, stale: 0, good: 1 });
  assert.deepEqual(close.readiness, { unseen: 1, review: 2, ready: 1 });
  assert.equal(close.domains.length, 2);
  assert.equal(close.domains[0].total, 2);
  assert.equal(close.domains[0].levels.new, 1);
  assert.equal(close.domains[0].readiness.unseen, 1);
  assert.equal(
    close.workload.reduce((sum, count) => sum + count, 0),
    3,
  );
  assert.ok(close.forecast[0].score > close.forecast.at(-1).score);
  assert.deepEqual(memoryOverview(index, bank, now, now + 3 * MEMORY_DAY).readiness, {
    unseen: 1,
    review: 3,
    ready: 0,
  });
  assert.equal(memoryOverview(index, bank, now).readiness, null);
  assert.equal(memoryOverview(index, bank, now, now).readiness, null);
});

test('retention grows beyond the review cap only after spaced correct retrievals', () => {
  const minute = 60_000;
  const events = [event('first', true, T)];
  const early = event('early', true, T + minute);
  assert.equal(get([...events, early]).stability, get(events).stability);
  assert.equal(get([...events, early]).reinforcedAt, T);
  for (let i = 0; i < 6; i++) {
    events.push(event('spaced-' + i, true, get(events).dueAt));
  }
  const strong = get(events);
  const now = strong.lastAt;
  assert.equal(strong.dueAt - now, 6 * 60 * minute);
  assert.equal(examReadiness(strong, now, now + 8 * 60 * minute), 'ready');
  assert.equal(examReadiness(strong, now, now + 3 * MEMORY_DAY), 'ready');
  assert.ok(memoryRetention(strong, now + MEMORY_DAY) < memoryRetention(strong, now));
  assert.equal(memoryRetention(strong, now + strong.stability), 0.5);
  const failed = get([...events, event('failed', false, now + minute)]);
  assert.equal(memoryRetention(failed, now + minute), 0);
  assert.equal(examReadiness(failed, now + minute, now + 2 * minute), 'review');
});

test('legacy V1 and V2 migrate before writes and new runtimes use distinct writer IDs', async () => {
  const oldEvents = [
    event('0123456789abcdef0123456789abcdef', true, T),
    event('old_custom-ID', false, T + 1, 'ccao', '1', 'exam'),
    event('w0123456789abcdef0123456789abcdef_0000000001', true, T - 10),
    event(
      'w0123456789abcdef0123456789abcdef_0000000003',
      false,
      8640000000000000,
      'ccdf',
      'removed',
      'exam',
    ),
  ];
  const packed = compactMemoryLedger(ledger(oldEvents));
  const storage = new Storage();
  vi.stubGlobal('localStorage', storage);
  for (const old of [ledger(oldEvents), packV2(oldEvents)]) {
    storage.setItem(MEMORY_KEY, JSON.stringify(old));
    assert.deepEqual(sortedEvents(readMemoryLedger()), sortedEvents(packed));
    assert.deepEqual(JSON.parse(storage.getItem(MEMORY_KEY)), packed);
    assert.equal(writeMemoryEvents(oldEvents), 0);
  }
  const firstRuntime = await import('#/memory/history.ts');
  const a = firstRuntime.memoryEvent('ccaf', '1', true, 'learn', T);
  const b = firstRuntime.memoryEvent('ccaf', '1', false, 'exam', T + 1);
  assert.notEqual(a.id, b.id);
  assert.equal(a.id.slice(0, 33), b.id.slice(0, 33));
  commitMemoryState('learn', { checked: true }, [a]);
  commitMemoryState('exam', { phase: 'result' }, [b]);
  vi.resetModules();
  const nextRuntime = await import('#/memory/history.ts');
  assert.deepEqual(
    sortedEvents(nextRuntime.readMemoryLedger()),
    sortedEvents(ledger([...oldEvents, a, b])),
  );
  const c = nextRuntime.memoryEvent('ccaf', '1', true, 'learn', T + 2);
  assert.notEqual(c.id.slice(0, 33), a.id.slice(0, 33));
});

test('due and focus filters reflect new history and retain checked answers when filtering', () => {
  vi.stubGlobal('localStorage', new Storage());
  const bank = {
    cert: 'ccaf',
    qs: ['1', '2', '3'].map((id, i) => ({ id, topic: i === 2 ? 'd2' : 'd1' })),
  };
  const now = Date.now();
  const dueHistory = ledger([event('due', false, now - 11 * 60_000)]);
  assert.equal(
    memoryFilterOptions(buildMemoryIndex(emptyMemoryLedger()), bank, now).find(
      (o) => o.value === 'due',
    ).count,
    0,
  );
  localStorage.setItem(MEMORY_KEY, JSON.stringify(dueHistory));
  const options = memoryFilterOptions(buildMemoryIndex(dueHistory), bank, now);
  assert.equal(options.find((o) => o.value === 'due').count, 1);
  assert.ok(options.find((o) => o.value === 'focus').count >= 1);
  assert.deepEqual(learnPool(bank, [], ['due']), ['1']);
  assert.ok(learnPool(bank, [], ['focus']).includes('1'));
  const filtered = changeOrder(
    bank,
    { ...savedRound, shuffle: false, domains: ['d1'], memoryFilters: ['new', 'weak'] },
    false,
    true,
  );
  assert.deepEqual(filtered.order, ['1', '2']);
  assert.deepEqual(filtered.ans, savedRound.ans);
  assert.deepEqual(filtered.checked, savedRound.checked);
});

test('retrying one incorrect answer preserves its history and records the next submission once', () => {
  vi.stubGlobal('localStorage', new Storage());
  const bank = { cert: 'ccaf', byId: { 1: { m: 2, a: ['a', 'b'] } } };
  const initial = { order: ['1'], idx: 0, ans: { 1: ['a'] }, checked: {} };
  assert.equal(checkAnswer(bank, { ...initial, ans: {} }, false), null);
  assert.equal(readMemoryLedger().events.length, 0);
  const wrong = checkAnswer(bank, initial, false);
  assert.ok(wrong);
  const history = readMemoryLedger().events;
  const retry = retryCurrentQuestion(wrong, '1', false);
  assert.ok(retry);
  assert.deepEqual(readMemoryLedger().events, history);
  assert.deepEqual(retry.ans, {});
  assert.deepEqual(retry.checked, {});
  const right = checkAnswer(bank, { ...retry, ans: { 1: ['a', 'b'] } }, true);
  assert.ok(right);
  assert.equal(readMemoryLedger().events.length, 2);
  assert.deepEqual(
    readMemoryLedger().events.map((e) => e.correct),
    [false, true],
  );
  assert.equal(checkAnswer(bank, right, true), null);
});
