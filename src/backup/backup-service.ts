import { PREVIEW_BANK, SYNTHETIC_CERT } from '../catalog/bank-profile';
import type { CertId, PracticeMode, Language, StudyLanguage } from '../catalog/types';
import {
  EXPLANATION_LANGUAGE_KEY,
  contentLocales,
  contentLanguageKey,
  scopedStudyLanguage,
  isDisplayLanguage,
  isUiLanguage,
  isExplanationPreference,
  isStudyLanguage,
  normalizeStudyLanguage,
  QUESTION_LANGUAGE_KEY,
  UI_LANGUAGE_KEY,
} from '../core/language';
import type { BackupStorage, MemoryEvent } from '../memory/types';
type JsonRecord = Record<string, unknown>;
type BackupSessions = Partial<Record<CertId, Partial<Record<PracticeMode, JsonRecord>>>>;
const modesList: PracticeMode[] = ['learn', 'exam'];

const isScopedExplanation = (value: unknown) =>
  isExplanationPreference(value) && (value === 'auto' || contentLocales().includes(value));

const isLanguage = (value: unknown): value is Language | StudyLanguage =>
  value === 'both' ||
  (isStudyLanguage(value) && scopedStudyLanguage(value) === normalizeStudyLanguage(value));

import { KEY, notifyStorageChange } from '../core/storage.ts';
import { readMemoryLedger, writeMemoryEvents } from '../memory/history.ts';
import {
  MEMORY_KEY,
  MEMORY_CERTS,
  memoryFilterValue,
  emptyMemoryLedger,
  validMemoryTime,
  compactMemoryLedger,
  validateMemoryLedger,
  mergeMemoryLedgers,
} from '../memory/ledger.ts';

/* BEGIN FULL BACKUP */
// Explicit allowlist: never import arbitrary localStorage keys or question banks.
const BACKUP_SCHEMA = 'claude-cert-practice-backup';
const BACKUP_LANG_KEY = QUESTION_LANGUAGE_KEY;

const backupObject = (v: unknown): v is JsonRecord =>
  v !== null && typeof v === 'object' && !Array.isArray(v);

const backupOwn = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

const backupId = (v: unknown): v is string =>
  typeof v === 'string' &&
  v.length > 0 &&
  v.length <= 128 &&
  !['__proto__', 'constructor', 'prototype'].includes(v);

const backupIds = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every(backupId) && new Set(v).size === v.length;

const backupInt = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;

const backupError = () => Error('backup.invalid');

function backupMap(value: unknown, check: (v: unknown) => boolean) {
  if (!backupObject(value) || !Object.entries(value).every(([id, v]) => backupId(id) && check(v)))
    throw backupError();
}

function backupSession(value: unknown, cert: string, mode: string) {
  if (!backupObject(value)) throw backupError();
  const allowed =
    mode === 'learn'
      ? [
          'topic',
          'size',
          'memoryFilter',
          'domains',
          'memoryFilters',
          'examDeadline',
          'shuffle',
          'order',
          'idx',
          'ans',
          'checked',
          'optionOrders',
          'retry',
          'fullOrder',
          'memoryPending',
        ]
      : [
          'phase',
          'language',
          'domains',
          'topic',
          'size',
          'ids',
          'idx',
          'ans',
          'start',
          'end',
          'correct',
          'wrong',
          'practice',
          'flagged',
          'optionOrders',
          'memoryPending',
        ];
  if (Object.keys(value).some((k) => !allowed.includes(k))) throw backupError();

  const has = (k: string) => backupOwn(value, k);

  if (has('topic') && typeof value.topic !== 'string') throw backupError();
  if (
    has('size') &&
    (typeof value.size !== 'string' || !['ALL', '10', '20', '30', 'OFFICIAL'].includes(value.size))
  )
    throw backupError();
  if (has('ans')) backupMap(value.ans, backupIds);
  if (has('optionOrders') && value.optionOrders !== null)
    backupMap(
      value.optionOrders,
      (v) =>
        Array.isArray(v) &&
        v.length > 0 &&
        v.every(backupInt) &&
        new Set(v).size === v.length &&
        v.every((i) => i < v.length),
    );
  if (mode === 'learn') {
    if (
      !backupIds(value.order) ||
      !backupInt(value.idx) ||
      value.idx >= Math.max(1, value.order.length) ||
      !has('ans') ||
      !has('checked') ||
      typeof value.shuffle !== 'boolean'
    )
      throw backupError();
    backupMap(value.checked, (v) => typeof v === 'boolean');
    if (has('memoryFilter') && memoryFilterValue(value.memoryFilter) !== value.memoryFilter)
      throw backupError();
    if (has('domains') && !backupIds(value.domains)) throw backupError();
    if (
      has('memoryFilters') &&
      (!backupIds(value.memoryFilters) ||
        value.memoryFilters.some(
          (filter) => memoryFilterValue(filter) !== filter || filter === 'all',
        ))
    )
      throw backupError();
    if (has('examDeadline') && !validMemoryTime(value.examDeadline)) throw backupError();
    if (has('retry') && typeof value.retry !== 'boolean') throw backupError();
    if (has('fullOrder') && value.fullOrder !== null && !backupIds(value.fullOrder))
      throw backupError();
    if (
      value.retry &&
      (!backupIds(value.fullOrder) ||
        !value.order.every((id) => (value.fullOrder as string[]).includes(id)))
    )
      throw backupError();
  } else {
    if (value.phase !== 'intro' && value.phase !== 'run' && value.phase !== 'result')
      throw backupError();
    if (has('domains') && !backupIds(value.domains)) throw backupError();
    if (has('practice') && typeof value.practice !== 'boolean') throw backupError();
    if (
      has('language') &&
      (value.phase === 'intro' ||
        !isDisplayLanguage(value.language) ||
        !contentLocales(cert as CertId).includes(value.language))
    )
      throw backupError();
    if (has('flagged') && (value.phase === 'intro' || !backupIds(value.flagged)))
      throw backupError();
    if (value.phase !== 'intro') {
      if (
        !backupIds(value.ids) ||
        !value.ids.length ||
        !backupInt(value.idx) ||
        value.idx >= value.ids.length ||
        !has('ans') ||
        !validMemoryTime(value.start)
      )
        throw backupError();
      if (
        Array.isArray(value.flagged) &&
        !value.flagged.every((id) => (value.ids as string[]).includes(id))
      )
        throw backupError();
      if (
        value.phase === 'result' &&
        (!validMemoryTime(value.end) ||
          !backupInt(value.correct) ||
          value.correct > value.ids.length ||
          !backupIds(value.wrong) ||
          !value.wrong.every((id) => (value.ids as string[]).includes(id)) ||
          value.correct + value.wrong.length !== value.ids.length)
      )
        throw backupError();
    }
  }
  let pending: MemoryEvent[] = [];
  if (has('memoryPending')) {
    if (!Array.isArray(value.memoryPending)) throw backupError();
    pending = validateMemoryLedger({ ...emptyMemoryLedger(), events: value.memoryPending }).events;
    if (pending.some((e) => e.cert !== cert || e.mode !== mode)) throw backupError();
  }
  const session = { ...value };
  delete session.memoryPending;
  return { session, pending };
}

function backupRead(storage: BackupStorage, key: string): unknown {
  const raw = storage.getItem(key);

  return raw === null ? null : JSON.parse(raw);
}

function backupSnapshot(storage: BackupStorage) {
  const sessions: BackupSessions = {},
    pending: MemoryEvent[] = [];
  for (const cert of MEMORY_CERTS) {
    const modes: Partial<Record<PracticeMode, JsonRecord>> = {};
    for (const mode of modesList) {
      const value = backupRead(storage, KEY(cert, mode));
      if (value === null) continue;
      const checked = backupSession(value, cert, mode);
      modes[mode] = checked.session;
      pending.push(...checked.pending);
    }
    if (Object.keys(modes).length) sessions[cert] = modes;
  }
  const lang = backupRead(storage, BACKUP_LANG_KEY);
  if (lang !== null && !isLanguage(lang)) throw backupError();
  const uiLang = backupRead(storage, UI_LANGUAGE_KEY);
  if (uiLang !== null && !isUiLanguage(uiLang)) throw backupError();
  const explanationLang = backupRead(storage, EXPLANATION_LANGUAGE_KEY);
  if (explanationLang !== null && !isScopedExplanation(explanationLang)) throw backupError();
  const syntheticLang = PREVIEW_BANK
    ? backupRead(storage, contentLanguageKey(BACKUP_LANG_KEY, SYNTHETIC_CERT))
    : null;
  const syntheticExplanationLang = PREVIEW_BANK
    ? backupRead(storage, contentLanguageKey(EXPLANATION_LANGUAGE_KEY, SYNTHETIC_CERT))
    : null;
  if (syntheticLang !== null && !isStudyLanguage(syntheticLang)) throw backupError();
  if (syntheticExplanationLang !== null && !isExplanationPreference(syntheticExplanationLang))
    throw backupError();

  return {
    sessions,
    settings: {
      ...(lang === null ? {} : { lang: normalizeStudyLanguage(lang) }),
      ...(uiLang === null ? {} : { uiLang }),
      ...(explanationLang === null ? {} : { explanationLang }),
      ...(syntheticLang === null ? {} : { syntheticLang: normalizeStudyLanguage(syntheticLang) }),
      ...(syntheticExplanationLang === null ? {} : { syntheticExplanationLang }),
    },
    pending,
  };
}

function backupValidate(value: unknown) {
  if (
    !backupObject(value) ||
    value.schema !== BACKUP_SCHEMA ||
    value.version !== 1 ||
    !backupObject(value.sessions) ||
    !backupObject(value.settings) ||
    Object.keys(value.sessions).some((cert) => !MEMORY_CERTS.includes(cert as CertId)) ||
    Object.keys(value.settings).some(
      (key) =>
        ![
          'lang',
          'uiLang',
          'explanationLang',
          'theme',
          ...(PREVIEW_BANK ? ['syntheticLang', 'syntheticExplanationLang'] : []),
        ].includes(key),
    ) ||
    (backupOwn(value.settings, 'uiLang') && !isUiLanguage(value.settings.uiLang)) ||
    (backupOwn(value.settings, 'explanationLang') &&
      !isScopedExplanation(value.settings.explanationLang)) ||
    (backupOwn(value.settings, 'syntheticLang') &&
      !isStudyLanguage(value.settings.syntheticLang)) ||
    (backupOwn(value.settings, 'syntheticExplanationLang') &&
      !isExplanationPreference(value.settings.syntheticExplanationLang)) ||
    (backupOwn(value.settings, 'lang') && !isLanguage(value.settings.lang))
  )
    throw backupError();
  const sessions: BackupSessions = {},
    pending: MemoryEvent[] = [];
  for (const [cert, modes] of Object.entries(value.sessions)) {
    if (
      !backupObject(modes) ||
      Object.keys(modes).some((mode) => !['learn', 'exam'].includes(mode))
    )
      throw backupError();
    const checkedModes: Partial<Record<PracticeMode, JsonRecord>> = {};
    sessions[cert as CertId] = checkedModes;
    for (const [mode, session] of Object.entries(modes)) {
      const checked = backupSession(session, cert, mode);
      checkedModes[mode as PracticeMode] = checked.session;
      pending.push(...checked.pending);
    }
  }
  const memory = mergeMemoryLedgers(validateMemoryLedger(value.memory), {
    ...emptyMemoryLedger(),
    events: pending,
  }).ledger;

  // Older backups may contain an appearance preference; ignore it without rejecting study data.
  const lang = value.settings.lang;

  return {
    sessions,
    settings: {
      ...(isLanguage(lang) ? { lang: normalizeStudyLanguage(lang) } : {}),
      ...(isUiLanguage(value.settings.uiLang) ? { uiLang: value.settings.uiLang } : {}),
      ...(isScopedExplanation(value.settings.explanationLang)
        ? { explanationLang: value.settings.explanationLang }
        : {}),
      ...(PREVIEW_BANK && isStudyLanguage(value.settings.syntheticLang)
        ? { syntheticLang: normalizeStudyLanguage(value.settings.syntheticLang) }
        : {}),
      ...(PREVIEW_BANK && isExplanationPreference(value.settings.syntheticExplanationLang)
        ? { syntheticExplanationLang: value.settings.syntheticExplanationLang }
        : {}),
    },
    memory,
  };
}

function memoryExportText(storage: BackupStorage = localStorage) {
  const snapshot = backupSnapshot(storage);
  // Export pending journal events without requiring extra free storage or mutating local data.
  const ledger = mergeMemoryLedgers(readMemoryLedger(storage, false), {
    ...emptyMemoryLedger(),
    events: snapshot.pending,
  }).ledger;
  const value = {
    schema: BACKUP_SCHEMA,
    version: 1,
    memory: compactMemoryLedger(ledger),
    sessions: snapshot.sessions,
    settings: snapshot.settings,
  };

  return { text: JSON.stringify(value), count: ledger.events.length };
}

// A multi-key localStorage update is not a transaction. Validate and prepare
// everything first, then restore original values on a failed write.
function backupApply(storage: BackupStorage, changes: Map<string, string>) {
  const originals = new Map([...changes.keys()].map((k) => [k, storage.getItem(k)])),
    written: string[] = [];
  try {
    for (const [key, raw] of changes) {
      if (originals.get(key) === raw) continue;
      storage.setItem(key, raw);
      written.push(key);
    }
  } catch {
    let rollbackFailed = false;
    for (const key of written.reverse()) {
      try {
        const raw = originals.get(key);
        if (raw == null) storage.removeItem(key);
        else storage.setItem(key, raw);
      } catch {
        rollbackFailed = true;
      }
    }
    if (rollbackFailed) throw Error('backup.rollbackFailed');
    throw Error('backup.saveFailed');
  }
}

function memoryImportText(text: string, policy = 'keep', storage: BackupStorage = localStorage) {
  if (typeof text !== 'string' || !text.trim()) throw Error('backup.pasteRequired');
  if (new Blob([text]).size > 10 * 1024 * 1024) throw Error('backup.dataLimit');
  const value = JSON.parse(text.trim());
  if (value?.schema !== BACKUP_SCHEMA) {
    const incoming = validateMemoryLedger(value);
    const added = writeMemoryEvents(incoming.events, storage);
    if (typeof window !== 'undefined' && storage === window.localStorage) notifyStorageChange();
    return { added, existing: incoming.events.length - added };
  }
  if (!['keep', 'restore'].includes(policy)) throw backupError();
  const incoming = backupValidate(value),
    local = backupSnapshot(storage);
  const before = mergeMemoryLedgers(readMemoryLedger(storage, false), {
    ...emptyMemoryLedger(),
    events: local.pending,
  }).ledger;
  const merged = mergeMemoryLedgers(before, incoming.memory);
  const changes = new Map<string, string>();
  let restored = 0,
    kept = 0;
  for (const cert of MEMORY_CERTS)
    for (const mode of modesList) {
      const current = local.sessions[cert]?.[mode],
        next = incoming.sessions[cert]?.[mode];
      if (next && (!current || policy === 'restore')) {
        changes.set(KEY(cert, mode), JSON.stringify(next));
        if (JSON.stringify(current) !== JSON.stringify(next)) restored++;
      } else if (current && next && JSON.stringify(current) !== JSON.stringify(next)) kept++;
      // Local pending journals were merged before any session is replaced.
      // Leave journals on kept sessions intact; later recovery is idempotent.
    }
  for (const [setting, key] of [
    ['lang', BACKUP_LANG_KEY],
    ['uiLang', UI_LANGUAGE_KEY],
    ['explanationLang', EXPLANATION_LANGUAGE_KEY],
    ['syntheticLang', contentLanguageKey(BACKUP_LANG_KEY, SYNTHETIC_CERT)],
    ['syntheticExplanationLang', contentLanguageKey(EXPLANATION_LANGUAGE_KEY, SYNTHETIC_CERT)],
  ] as const) {
    if (!backupOwn(incoming.settings, setting)) continue;
    if (!backupOwn(local.settings, setting) || policy === 'restore') {
      changes.set(key, JSON.stringify(incoming.settings[setting]));
      if (local.settings[setting] !== incoming.settings[setting]) restored++;
    } else if (local.settings[setting] !== incoming.settings[setting]) kept++;
  }
  changes.set(MEMORY_KEY, JSON.stringify(compactMemoryLedger(merged.ledger)));
  backupApply(storage, changes);
  if (typeof window !== 'undefined' && storage === window.localStorage) notifyStorageChange();
  return {
    full: true,
    added: merged.added,
    existing: incoming.memory.events.length - merged.added,
    restored,
    kept,
  };
}
/* END FULL BACKUP */

export { BACKUP_SCHEMA, BACKUP_LANG_KEY, memoryExportText, memoryImportText };
