import { topicIds } from '../catalog/selectors.js';
import { MEMORY_KEY, MEMORY_LABELS, memoryFilterValue } from './ledger.js';
import { readMemoryLedger } from './history.js';
import { blankMemoryStats, buildMemoryIndex, memoryStatus, memoryMatches } from './statistics.js';

let cachedMemoryRaw,
  cachedMemoryIndex = new Map(),
  memoryReadError = false;
function currentMemoryIndex() {
  try {
    const raw = localStorage.getItem(MEMORY_KEY);
    if (raw !== cachedMemoryRaw || memoryReadError) {
      cachedMemoryIndex = buildMemoryIndex(readMemoryLedger());
      cachedMemoryRaw = localStorage.getItem(MEMORY_KEY);
    }
    memoryReadError = false;
  } catch {
    memoryReadError = true;
    cachedMemoryIndex = new Map();
  }
  return cachedMemoryIndex;
}
function questionMemory(cert, id) {
  return currentMemoryIndex().get(cert + ':' + id) || blankMemoryStats();
}
function memoryTag(cert, id) {
  const stats = questionMemory(cert, id);
  const status = memoryStatus(stats);
  return {
    error: memoryReadError,
    status,
    label: MEMORY_LABELS[status],
    right: stats.right,
    wrong: stats.wrong,
  };
}
function learnPool(bank, topic, filter) {
  const cert = bank.cert;
  const ids = topicIds(bank, topic),
    index = currentMemoryIndex(),
    now = Date.now();
  const selected = memoryFilterValue(filter);
  return ids.filter((id) =>
    memoryMatches(index.get(cert + ':' + id) || blankMemoryStats(), selected, now),
  );
}
function memoryFilterOptions(bank, topic) {
  const cert = bank.cert;
  const ids = topicIds(bank, topic),
    index = currentMemoryIndex(),
    now = Date.now();
  return Object.entries(MEMORY_LABELS).map(([value, label]) => {
    const count = ids.filter((id) =>
      memoryMatches(index.get(cert + ':' + id) || blankMemoryStats(), value, now),
    ).length;
    return { value, label: label + ' (' + count + ')' };
  });
}

export { questionMemory, memoryTag, learnPool, memoryFilterOptions };
