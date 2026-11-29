const DATA = Object.create(null);
const BY_ID = Object.create(null);
const QUESTION_COUNTS = Object.freeze({"ccaf":283,"ccao":193,"ccdf":155});
const BANK_LOADING = new Map();

// Load only the selected certification. Keep the original question IDs and order.
async function loadQuestionBank(cert) {
  if (DATA[cert]) return;
  if (!Object.prototype.hasOwnProperty.call(QUESTION_COUNTS, cert)) throw new Error('Bộ câu hỏi không hợp lệ.');
  if (BANK_LOADING.has(cert)) return BANK_LOADING.get(cert);

  const pending = (async () => {
    const response = await fetch(`${import.meta.env?.BASE_URL || "/"}data/${cert}.json`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const bank = await response.json();
    if (!bank || !Array.isArray(bank.qs) || bank.qs.length !== QUESTION_COUNTS[cert])
      throw new Error('Dữ liệu câu hỏi không đầy đủ.');

    const byId = Object.create(null);
    for (const q of bank.qs) {
      if (!q || typeof q.id !== 'string' || byId[q.id] ||
          typeof q.q !== 'string' || !Array.isArray(q.o) || !Array.isArray(q.a) ||
          !Array.isArray(q.v?.o) || q.v.o.length !== q.o.length ||
          !q.a.every(k => q.o.some(o => o.k === k)))
        throw new Error('Bộ câu hỏi chứa dữ liệu không hợp lệ.');
      byId[q.id] = q;
    }
    DATA[cert] = bank;
    BY_ID[cert] = byId;
  })();
  BANK_LOADING.set(cert, pending);
  try { await pending; } finally { BANK_LOADING.delete(cert); }
}

const ALL_IDS = id => DATA[id].qs.map(q => q.id);

export { DATA, BY_ID, QUESTION_COUNTS, loadQuestionBank, ALL_IDS };
