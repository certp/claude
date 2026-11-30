import * as ledger from '../src/memory/ledger.js';
const api = ledger;
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
import { chromium, firefox, webkit } from 'playwright';
const base = process.env.APP_BASE || '/';
const output = fileURLToPath(new URL('../dist/client/', import.meta.url));
const T = 1700000000000;
const events = [
  {
    id: '0123456789abcdef0123456789abcdef',
    cert: 'ccaf',
    questionId: '1232',
    correct: true,
    at: T,
    mode: 'learn',
  },
  { id: 'old_custom-ID', cert: 'ccao', questionId: '1', correct: false, at: T + 1, mode: 'exam' },
  {
    id: 'w0123456789abcdef0123456789abcdef_0000000001',
    cert: 'ccaf',
    questionId: '1232',
    correct: true,
    at: T - 10,
    mode: 'learn',
  },
  {
    id: 'w0123456789abcdef0123456789abcdef_0000000003',
    cert: 'ccdf',
    questionId: 'removed',
    correct: false,
    at: 8640000000000000,
    mode: 'exam',
  },
];
const v1 = { ...api.emptyMemoryLedger(), events };
const v2 = {
  schema: v1.schema,
  version: 2,
  groups: events.map((e) => [
    e.cert,
    e.questionId,
    e.at,
    [[e.id, 0, (e.correct ? 1 : 0) | (e.mode === 'exam' ? 2 : 0)]],
  ]),
};
const v3 = api.compactMemoryLedger(v1);
const expected = api.validateMemoryLedger(v3).events;
const engine = process.argv[2];
assert.ok(['chromium', 'firefox', 'webkit'].includes(engine));
const types = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  // Keep the browser codec fixture separate from the production bundle.
  if (path === '/codec-fixture/') {
    res.setHeader('Content-Type', 'text/html');
    res.end('<!doctype html><title>Memory codec test</title>');
    return;
  }
  if (/^\/src\/memory\/(ledger|history)\.js$/.test(path)) {
    res.setHeader('Content-Type', 'application/javascript');
    res.end(readFileSync(new URL('..' + path, import.meta.url)));
    return;
  }
  if (!path.startsWith(base)) {
    res.writeHead(404).end();
    return;
  }
  try {
    let file = resolve(output, decodeURIComponent(path.slice(base.length)));
    const root = resolve(output);
    if (file !== root && !file.startsWith(root + sep)) {
      res.writeHead(403).end();
      return;
    }
    if (statSync(file).isDirectory()) file = resolve(file, 'index.html');
    res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream');
    res.end(readFileSync(file));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
let browser;
try {
  browser = await { chromium, firefox, webkit }[engine].launch();
  let context = await browser.newContext(),
    page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const appUrl = origin + base;
  await page.goto(origin + '/codec-fixture/');
  const result = await page.evaluate(
    async ({ v1, v2, v3 }) => {
      const api = {
        ...(await import('/src/memory/ledger.js')),
        ...(await import('/src/memory/history.js')),
      };
      const imported = api.validateMemoryLedger(v3).events;
      const migrations = [v1, v2].map((old) => {
        localStorage.setItem(api.MEMORY_KEY, JSON.stringify(old));
        const events = api.readMemoryLedger().events;
        const saved = JSON.parse(localStorage.getItem(api.MEMORY_KEY));
        return {
          events,
          saved,
          added: api.writeMemoryEvents(api.validateMemoryLedger(old).events),
        };
      });
      const a = api.memoryEvent('ccaf', '1232', true, 'learn', 1700000000000);
      const b = api.memoryEvent('ccaf', '1232', false, 'exam', 1700000000001);
      api.commitMemoryState('learn', { checked: true }, [a]);
      api.commitMemoryState('exam', { phase: 'result' }, [b]);
      return {
        imported,
        migrations,
        a,
        b,
        exported: JSON.parse(localStorage.getItem(api.MEMORY_KEY)),
      };
    },
    { v1, v2, v3 },
  );
  const byId = (events) => events.slice().sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  assert.deepEqual(byId(result.imported), byId(expected));
  for (const m of result.migrations) {
    assert.deepEqual(byId(m.events), byId(expected));
    assert.deepEqual(m.saved, v3);
    assert.equal(m.added, 0);
  }
  assert.notEqual(result.a.id, result.b.id);
  assert.equal(result.a.id.slice(0, 33), result.b.id.slice(0, 33));
  assert.deepEqual(
    byId(api.validateMemoryLedger(result.exported).events),
    byId([...expected, result.a, result.b]),
  );
  await page.reload();
  const after = await page.evaluate(
    async () => (await import('/src/memory/history.js')).readMemoryLedger().events.length,
  );
  assert.equal(after, expected.length + 2);
  // Actual UI: verify course navigation, selected/checked answers, shuffled order,
  // retries, pasted legacy exports and clipboard denial fallback.
  await context.close();
  context = await browser.newContext();
  page = await context.newPage();
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto(appUrl);
  await page.locator('[data-cert="ccaf"]').waitFor();
  assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'), 'noindex');
  assert.equal(
    await page.locator('.cards').evaluate((el) => getComputedStyle(el).display),
    'grid',
    'Tailwind CSS compiled and loaded',
  );
  const originalViewport = page.viewportSize();
  const desktopColumns = await page
    .locator('.cards')
    .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
  assert.ok(desktopColumns > 1, 'Desktop certificate grid uses multiple columns');
  const lightBackground = await page
    .locator('body')
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  await page.emulateMedia({ colorScheme: 'dark' });
  const darkBackground = await page
    .locator('body')
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  assert.notEqual(darkBackground, lightBackground, 'System dark mode changes theme tokens');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(
    await page
      .locator('.cards')
      .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length),
    1,
    'Mobile certificate grid uses one column',
  );
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    'Home has no horizontal overflow on mobile',
  );
  await page.setViewportSize(originalViewport);
  const assertNoBackup = async () => {
    assert.equal(await page.locator('.memory-data, #memory-export, #memory-import').count(), 0);
  };
  const assertHomeBackup = async () => {
    await page.locator('.home > .memory-data').waitFor();
    assert.equal(await page.locator('.memory-data').count(), 1);
    await page.locator('#memory-export').waitFor();
    await page.locator('#memory-import').waitFor();
  };
  await assertHomeBackup();
  const enter = async (cert) => {
    await page.locator('[data-cert="' + cert + '"]').click();
    await page.locator('#main-slot .qcard').waitFor();
    await assertNoBackup();
  };
  const home = async () => {
    await page.locator('#btn-home').click();
    await page.locator('[data-cert="ccaf"]').waitFor();
    await assertHomeBackup();
  };
  const stored = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('ccprac.v1.ccaf.learn')));
  // Verify backwards-compatible hash bookmarks and direct static routes.
  await page.goto(appUrl + '#/ccaf/learn');
  await page.waitForURL(
    (url) => url.pathname.endsWith('/ccaf/learn/') || url.pathname.endsWith('/ccaf/learn'),
  );
  await page.locator('#main-slot .qcard').waitFor();
  await assertNoBackup();
  assert.equal(
    await page.locator('.qtext').evaluate((el) => getComputedStyle(el).fontWeight),
    '700',
    'Question stem remains bold',
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#settings-toggle').waitFor({ state: 'visible' });
  assert.ok(
    await page.locator('#header-actions').isHidden(),
    'Mobile settings initially collapsed',
  );
  await page.locator('#settings-toggle').click();
  await page.locator('#header-actions').waitFor({ state: 'visible' });
  await page.locator('#settings-toggle').click();
  await page.locator('#header-actions').waitFor({ state: 'hidden' });
  await page.locator('.map-toggle').click();
  await page.locator('#map-slot').waitFor({ state: 'visible' });
  await page.locator('.map-toggle').click();
  await page.locator('#map-slot').waitFor({ state: 'hidden' });
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    'Practice has no horizontal overflow on mobile',
  );
  await page.setViewportSize(originalViewport);
  await page.locator('#question-count').selectOption('10');
  await page.locator('[data-order="rnd"]').click();
  const questions = JSON.parse(
    readFileSync(new URL('../data/ccaf.json', import.meta.url), 'utf8'),
  ).qs;
  const byQuestion = new Map(questions.map((q) => [q.id, q]));
  const initial = await stored();
  const first = byQuestion.get(initial.order[0]);
  for (const k of first.a) await page.locator('#main-slot [data-opt="' + k + '"]').click();
  await page.locator('#btn-check').click();
  await page.locator('#btn-next').waitFor();
  assert.equal(
    await page.locator('#btn-check').count(),
    0,
    'checked answer cannot be counted twice',
  );
  await page.locator('#btn-next').click();
  const next = byQuestion.get(initial.order[1]);
  await page.locator('#main-slot [data-opt="' + next.o[0].k + '"]').click();
  const snapshot = await stored();
  assert.equal(snapshot.checked[first.id], true);
  assert.equal(snapshot.idx, 1);
  assert.deepEqual(snapshot.ans[next.id], [next.o[0].k]);
  await home();
  await enter('ccao');
  await home();
  await enter('ccaf');
  assert.deepEqual(await stored(), snapshot);
  assert.equal(
    await page.locator('#main-slot [data-opt="' + next.o[0].k + '"]').getAttribute('aria-pressed'),
    'true',
  );
  await page.reload();
  await page.locator('#main-slot .qcard').waitFor();
  assert.deepEqual(await stored(), snapshot);
  await assertNoBackup();
  await home();
  // Copy/paste stays available without Clipboard API permission, on Home only.
  await page.locator('#memory-export').click();
  const exportText = await page.locator('#memory-text').inputValue();
  assert.equal(JSON.parse(exportText).schema, 'claude-cert-practice-backup');
  assert.equal(JSON.parse(exportText).memory.version, 3);
  assert.equal(await page.locator('#memory-text').getAttribute('readonly'), '');
  assert.equal(api.validateMemoryLedger(JSON.parse(exportText).memory).events.length, 1);
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: () => Promise.reject(new Error('denied')) },
    });
  });
  await page.locator('#memory-transfer-action').click();
  await page.locator('#memory-message').filter({ hasText: 'Không thể tự động sao chép' }).waitFor();
  assert.equal(await page.locator('#memory-text').inputValue(), exportText);
  await page.locator('#memory-import').click();
  await page.locator('#memory-text').fill('bad JSON');
  await page.locator('#memory-transfer-action').click();
  await page.locator('#memory-message').filter({ hasText: 'Không thể import' }).waitFor();
  assert.equal(await page.locator('#memory-text').inputValue(), 'bad JSON');
  await page.locator('#memory-text').fill(exportText);
  await page.locator('#memory-transfer-action').click();
  await page
    .locator('#memory-message')
    .filter({ hasText: '0 lượt mới; 1 lượt đã tồn tại' })
    .waitFor();
  assert.deepEqual(await stored(), snapshot, 'import must not reset active round');
  await page.locator('#memory-import').click();
  await page.locator('#memory-text').fill(JSON.stringify(v1));
  await page.locator('#memory-transfer-action').click();
  await page.locator('#memory-message').filter({ hasText: '4 lượt mới' }).waitFor();
  assert.deepEqual(await stored(), snapshot);
  await page.locator('#memory-export').click();
  const homeText = await page.locator('#memory-text').inputValue();
  assert.equal(api.validateMemoryLedger(JSON.parse(homeText).memory).events.length, 5);
  await enter('ccaf');
  assert.deepEqual(await stored(), snapshot);
  await home();
  // Restore a full backup from a different device, with a conflicting active round
  // and an unfinished exam. Verify that the UI reloads imported state immediately.
  const full = JSON.parse(homeText);
  full.sessions.ccaf.learn = { ...snapshot, idx: 0 };
  full.sessions.ccaf.exam = {
    phase: 'run',
    domains: ['d1'],
    size: '10',
    ids: snapshot.order,
    idx: 1,
    ans: { [snapshot.order[0]]: [first.a[0]] },
    start: T,
    optionOrders: snapshot.optionOrders,
  };
  full.settings = { lang: 'vi' };
  await page.locator('#memory-import').click();
  await page.locator('#memory-text').fill(JSON.stringify(full));
  await page.locator('#backup-policy').selectOption('keep');
  await page.locator('#memory-transfer-action').click();
  await page.locator('#memory-message').filter({ hasText: 'giữ 1 mục' }).waitFor();
  assert.deepEqual(await stored(), snapshot);
  await page.locator('#memory-import').click();
  await page.locator('#memory-text').fill(JSON.stringify(full));
  await page.locator('#backup-policy').selectOption('restore');
  await page.locator('#memory-transfer-action').click();
  await page.locator('#memory-message').filter({ hasText: 'Khôi phục 1 mục' }).waitFor();
  assert.equal((await stored()).idx, 0);
  await enter('ccaf');
  assert.ok(
    (await page.locator('[data-lang="vi"]').getAttribute('class')).split(' ').includes('on'),
  );
  // Keep this real navigation after the earlier SPA navigation and reload.
  // Playwright 1.56.1 crashed WebKit here; fixed in 1.57.0 (upstream #43949).
  await page.goto(appUrl + 'ccao/exam/');
  await page.locator('#btn-start').waitFor();
  await assertNoBackup();
  await page.goto(appUrl + 'ccaf/exam/');
  await page.locator('#main-slot .qcard').waitFor();
  assert.deepEqual(
    await page.evaluate(() => JSON.parse(localStorage.getItem('ccprac.v1.ccaf.exam'))),
    full.sessions.ccaf.exam,
  );
  await assertNoBackup();
  await home();
  await page.locator('#memory-export').click();
  const examBackup = JSON.parse(await page.locator('#memory-text').inputValue());
  assert.deepEqual(examBackup.sessions.ccaf.exam, full.sessions.ccaf.exam);
  assert.equal(api.validateMemoryLedger(examBackup.memory).events.length, 5);
  await page.goto(appUrl + 'ccaf/exam/');
  await page.locator('#btn-submit').click();
  await page.locator('#modal-root [data-x="0"]').click();
  await page.locator('#modal-root').waitFor({ state: 'detached' });
  assert.equal(await page.locator('#btn-submit').count(), 1);
  await page.locator('#btn-submit').click();
  await page.locator('#modal-root [data-x="1"]').click();
  await page.locator('#btn-retake').waitFor();
  await assertNoBackup();
  await page.locator('#btn-review-all').click();
  await page.locator('#exam-review .qcard').waitFor();
  assert.ok(
    await page.locator('#exam-review [data-opt]').first().isDisabled(),
    'review is read-only',
  );
  await page.locator('#btn-retake').click();
  await page.locator('#btn-start').waitFor();
  await page.locator('#exam-clear-all').click();
  await page.locator('#btn-start:disabled').waitFor();
  assert.ok(await page.locator('#btn-start').isDisabled());
  await page.locator('#exam-select-all').click();
  await page.locator('#btn-start:enabled').waitFor();
  assert.ok(await page.locator('#btn-start').isEnabled());
  await home();
  assert.deepEqual(pageErrors, [], 'No uncaught application errors');
  await context.close();
  console.log(
    'PASS ' +
      engine +
      ': actual course resume, reload, paste import, clipboard fallback and round preservation',
  );
  console.log(
    'PASS ' +
      engine +
      ': V1/V2 migration, wire fixture, writer IDs, persistence and export roundtrip',
  );
} finally {
  if (browser) await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
