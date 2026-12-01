import * as ledger from '../../src/memory/ledger.ts';
const api = ledger;
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { test, expect, type Page } from '@playwright/test';

import type { Question } from '../../src/catalog/types';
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

test('memory codec migrates V1/V2, preserves writer identity and survives reload', async ({
  page,
  baseURL,
}) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto(new URL('/codec-fixture/', baseURL).href);
  const result = await page.evaluate(
    async ({ v1, v2, v3 }) => {
      const api = {
        ...(await import('/src/memory/ledger.ts')),
        ...(await import('/src/memory/history.ts')),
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
    async () => (await import('/src/memory/history.ts')).readMemoryLedger().events.length,
  );
  assert.equal(after, expected.length + 2);

  expect(pageErrors).toEqual([]);
});

function productionPractice(page: Page) {
  const assertNoBackup = async () => {
    assert.equal(await page.locator('.memory-data, #memory-export, #memory-import').count(), 0);
  };

  const assertHomeBackup = async () => {
    await page.locator('.home > .memory-data').waitFor();
    assert.equal(await page.locator('.memory-data').count(), 1);
    await page.locator('#memory-export').waitFor();
    await page.locator('#memory-import').waitFor();
  };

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

  return { assertNoBackup, assertHomeBackup, enter, home, stored };
}

async function seedBackupRound(page: Page, appUrl: string, withLegacy = false) {
  const questions: Question[] = JSON.parse(
    readFileSync(new URL('../../data/ccaf.json', import.meta.url), 'utf8'),
  ).qs;
  const first = questions[0];
  const next = questions[1];
  const snapshot = {
    order: questions.slice(0, 10).map((question) => question.id),
    idx: 1,
    ans: { [first.id]: first.a, [next.id]: [next.o[0].k] },
    checked: { [first.id]: true },
    topic: '',
    size: '10',
    memoryFilter: 'all',
    shuffle: false,
    optionOrders: null,
  };
  const learned = {
    id: 'abcdef0123456789abcdef0123456789',
    cert: 'ccaf',
    questionId: first.id,
    correct: true,
    at: T,
    mode: 'learn',
  } as const;
  const memory = api.compactMemoryLedger({
    ...api.emptyMemoryLedger(),
    events: withLegacy ? [learned, ...expected] : [learned],
  });

  await page.goto(appUrl);
  await page.evaluate(
    ({ snapshot, memory }) => {
      localStorage.setItem('ccprac.v1.ccaf.learn', JSON.stringify(snapshot));
      localStorage.setItem('ccprac.memory.v1', JSON.stringify(memory));
    },
    { snapshot, memory },
  );
  await page.reload();
  await expect(page.locator('[data-cert="ccaf"]')).toBeVisible();
  return { snapshot, first };
}

test('learning progress combines deadline, statistics and correct/incorrect segments', async ({
  page,
  baseURL,
}) => {
  const { snapshot } = await seedBackupRound(page, baseURL);
  await page.evaluate((snapshot) => {
    const second = snapshot.order[1];
    localStorage.setItem(
      'ccprac.v1.ccaf.learn',
      JSON.stringify({
        ...snapshot,
        ans: { ...snapshot.ans, [second]: [] },
        checked: { ...snapshot.checked, [second]: true },
      }),
    );
  }, snapshot);
  await page.goto(baseURL + 'ccaf/learn/');
  const panel = page.locator('#main-slot .stats');
  await expect(panel).toHaveCount(1);
  await expect(panel.locator('summary')).toBeVisible();
  await expect(panel.locator('#memory-overview')).toBeVisible();
  const progress = panel.getByRole('progressbar', { name: 'Tiến độ lượt học' });
  await expect(progress).toHaveAttribute('aria-valuenow', '20');
  await expect(progress).toHaveAttribute('aria-valuetext', '2/10 đã học, đúng 1, sai 1, còn 8');
  for (const outcome of ['correct', 'incorrect']) {
    await expect(progress.locator('[data-progress="' + outcome + '"]')).toHaveAttribute(
      'style',
      /width: 10%/,
    );
  }
  for (const width of [320, 390, 1366]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(panel.locator('#memory-overview')).toBeVisible();
    expect(await panel.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
      true,
    );
    const bounds = await panel.boundingBox();
    expect(bounds?.height).toBeLessThanOrEqual(width >= 1200 ? 62 : 100);
  }
});

test('production dashboard, learning and persisted progress', async ({ page, baseURL }) => {
  const appUrl = baseURL;
  const pageErrors = [];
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
  assert.equal(
    darkBackground,
    lightBackground,
    'Appearance remains light regardless of system preference',
  );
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
  for (const width of [320, 390, 430]) {
    await page.setViewportSize({ width, height: 844 });
    const firstAction = page.locator('[data-cert="ccaf"]');
    const bounds = await firstAction.boundingBox();
    assert.ok(bounds && bounds.y + bounds.height <= 550, 'First learning action is above the fold');
    assert.ok(bounds && bounds.height >= 44, 'Learning action meets mobile touch target');
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      'No dashboard horizontal overflow at narrow widths',
    );
    assert.equal(await page.locator('.cards .cert-card').count(), 4);
  }
  await page.setViewportSize(originalViewport);

  const { assertNoBackup, assertHomeBackup, enter, home, stored } = productionPractice(page);
  await assertHomeBackup();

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
  await page.getByRole('button', { name: 'Đóng cài đặt' }).click();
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
  await page.locator('#settings-toggle').click();
  await expect(page.locator('#question-count')).toHaveCount(0);
  await page.locator('[data-order="rnd"]').click();
  await page.getByRole('button', { name: 'Xong', exact: true }).click();
  const questions = JSON.parse(
    readFileSync(new URL('../../data/ccaf.json', import.meta.url), 'utf8'),
  ).qs;
  const byQuestion = new Map(questions.map((q) => [q.id, q]));
  const initial = await stored();
  assert.equal(initial.order.length, questions.length);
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
  await page.locator('#memory-export').click();
  const exported = JSON.parse(await page.locator('#memory-text').inputValue());
  assert.deepEqual(exported.sessions.ccaf.learn, snapshot);
  assert.equal(api.validateMemoryLedger(exported.memory).events.length, 1);
  assert.deepEqual(pageErrors, [], 'No uncaught application errors');
});

test('production backup export, clipboard fallback and legacy import', async ({
  page,
  baseURL,
}) => {
  const appUrl = baseURL;
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  const { assertHomeBackup, enter, home, stored } = productionPractice(page);
  const { snapshot } = await seedBackupRound(page, appUrl);
  await assertHomeBackup();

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
  assert.deepEqual(pageErrors, [], 'No uncaught application errors');
});

test('production full backup restore, exam resume, submission and review', async ({
  page,
  baseURL,
}) => {
  const appUrl = baseURL;
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  const { assertHomeBackup, assertNoBackup, enter, home, stored } = productionPractice(page);
  const { snapshot, first } = await seedBackupRound(page, appUrl, true);
  await assertHomeBackup();

  await page.locator('#memory-export').click();
  const homeText = await page.locator('#memory-text').inputValue();
  assert.equal(api.validateMemoryLedger(JSON.parse(homeText).memory).events.length, 5);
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
  await page.locator('#backup-policy').click();
  await page.getByRole('option', { name: 'Giữ dữ liệu thiết bị này (mặc định)' }).click();
  await page.locator('#memory-transfer-action').click();
  await page.locator('#memory-message').filter({ hasText: 'giữ 1 mục' }).waitFor();
  assert.deepEqual(await stored(), snapshot);
  await page.locator('#memory-import').click();
  await page.locator('#memory-text').fill(JSON.stringify(full));
  await page.locator('#backup-policy').click();
  await page.getByRole('option', { name: 'Ưu tiên dữ liệu từ backup' }).click();
  await page.locator('#memory-transfer-action').click();
  await page.locator('#memory-message').filter({ hasText: 'Khôi phục 1 mục' }).waitFor();
  assert.equal((await stored()).idx, 0);
  await enter('ccaf');
  await expect(page.locator('#language-select')).toContainText('Tiếng Việt');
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
});

test('static exam bookmark loads in a fresh browser context', async ({ page, baseURL }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto(baseURL + 'ccao/exam/');
  await expect(page.locator('#btn-start')).toBeVisible();
  await expect(page.locator('.memory-data')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#btn-start')).toBeVisible();
  expect(pageErrors).toEqual([]);
});

async function waitForLearningSession(page: Page) {
  await expect(page.locator('#main-slot .qcard')).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const session = JSON.parse(localStorage.getItem('ccprac.v1.ccaf.learn'));

        return !!session?.order?.[session.idx];
      }),
    )
    .toBe(true);
}

test('memory tags react to persisted history changes without navigating or answering', async ({
  page,
  baseURL,
}) => {
  await page.goto(baseURL + 'ccaf/learn/');
  await waitForLearningSession(page);
  const tag = page.locator('#main-slot .memory-tag');
  await expect(tag).toContainText('Đúng 0');
  await page.evaluate(() => {
    const session = JSON.parse(localStorage.getItem('ccprac.v1.ccaf.learn'));
    const ledger = {
      schema: 'claude-cert-practice-memory',
      version: 1,
      events: [
        {
          id: 'reactive-memory-test',
          cert: 'ccaf',
          questionId: session.order[session.idx],
          correct: true,
          at: Date.now(),
          mode: 'learn',
        },
      ],
    };
    localStorage.setItem('ccprac.memory.v1', JSON.stringify(ledger));
    window.dispatchEvent(new Event('ccprac:storage-change'));
  });
  await expect(tag).toContainText('Đúng 1');
  // Rendering statistics must not migrate or rewrite the persisted ledger.
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('ccprac.memory.v1')).version),
  ).toBe(1);
});

test('review filters update from history without redundant toolbar shortcuts', async ({
  page,
  baseURL,
}) => {
  await page.goto(baseURL + 'ccaf/learn/');
  await waitForLearningSession(page);
  await expect(page.locator('#memory-review-due, #memory-review-focus')).toHaveCount(0);
  const filter = page.getByRole('button', { name: 'Lọc câu hỏi' });
  const dialog = page.getByRole('dialog', { name: 'Lọc câu hỏi' });
  await filter.click();
  await expect(dialog.getByRole('button', { name: 'Đến hạn ôn (0)' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Đóng bộ lọc' }).click();
  await page.evaluate(() => {
    const session = JSON.parse(localStorage.getItem('ccprac.v1.ccaf.learn'));
    localStorage.setItem(
      'ccprac.memory.v1',
      JSON.stringify({
        schema: 'claude-cert-practice-memory',
        version: 1,
        events: [
          {
            id: 'due-review-test',
            cert: 'ccaf',
            questionId: session.order[session.idx],
            correct: false,
            at: Date.now() - 11 * 60_000,
            mode: 'learn',
          },
        ],
      }),
    );
    window.dispatchEvent(new Event('ccprac:storage-change'));
  });
  await expect(page.locator('#main-slot .memory-tag')).toContainText('Đến hạn ôn');
  await filter.click();
  await dialog.getByRole('button', { name: 'Đến hạn ôn (1)' }).click();
  await dialog.getByRole('button', { name: 'Áp dụng' }).click();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const session = JSON.parse(localStorage.getItem('ccprac.v1.ccaf.learn'));

        return [session.memoryFilters, session.order.length];
      }),
    )
    .toEqual([['due'], 1]);
  await page.reload();
  await expect(page.locator('#main-slot .memory-tag')).toContainText('Đến hạn ôn');
  await filter.click();
  await dialog.getByRole('button', { name: 'Đến hạn ôn (1)' }).click();
  await dialog.getByRole('button', { name: /^Ôn cấp tốc \(/ }).click();
  await dialog.getByRole('button', { name: 'Áp dụng' }).click();
  await expect
    .poll(() =>
      page.evaluate(() => JSON.parse(localStorage.getItem('ccprac.v1.ccaf.learn')).memoryFilters),
    )
    .toEqual(['focus']);
  await expect(page.locator('#main-slot .memory-tag')).toContainText('Đến hạn ôn');
});

test('exam deadline changes projected readiness and persists on reload', async ({
  page,
  baseURL,
}) => {
  await page.goto(baseURL + 'ccaf/learn/');
  await waitForLearningSession(page);
  await page.evaluate(() => {
    const session = JSON.parse(localStorage.getItem('ccprac.v1.ccaf.learn'));
    const now = Date.now();
    localStorage.setItem(
      'ccprac.memory.v1',
      JSON.stringify({
        schema: 'claude-cert-practice-memory',
        version: 1,
        events: [40, 30, 0].map((minutes, i) => ({
          id: 'exam-deadline-' + i,
          cert: 'ccaf',
          questionId: session.order[session.idx],
          correct: true,
          at: now - minutes * 60_000,
          mode: 'learn',
        })),
      }),
    );
    window.dispatchEvent(new Event('ccprac:storage-change'));
  });
  await page.getByText('Thi khi nào? Đặt thời điểm thi').click();
  const picker = page.locator('#exam-deadline');
  const timezone = page.locator('#exam-deadline-timezone');
  const zone = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  await expect(timezone).toContainText(zone);
  const save = page.getByRole('button', { name: 'Lưu', exact: true });

  for (const [hours, expected] of [
    [1, 'Dự kiến nhớ đến giờ thi'],
    [72, 'Cần ôn trước thi'],
  ] as const) {
    const local = await page.evaluate((hours) => {
      const at = new Date(Date.now() + hours * 3_600_000);

      return new Date(at.getTime() - at.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
    }, hours);
    await picker.fill(local);
    await expect(timezone).toContainText(zone);
    await expect(timezone).toContainText(/UTC[+-]\d{2}:\d{2}/);
    await save.click();
    await expect(page.locator('#main-slot .memory-tag')).toContainText(expected);
  }
  await page.reload();
  await expect(page.locator('#main-slot .memory-tag')).toContainText('Cần ôn trước thi');
  const countdown = page.locator('summary').filter({ hasText: 'đến giờ thi' });
  const overviewTrigger = page.locator('#memory-overview');
  await page.setViewportSize({ width: 1366, height: 900 });
  const countdownBox = await countdown.boundingBox();
  const overviewBox = await overviewTrigger.boundingBox();
  expect(countdownBox).not.toBeNull();
  expect(overviewBox).not.toBeNull();
  expect(
    Math.abs(countdownBox.y + countdownBox.height / 2 - overviewBox.y - overviewBox.height / 2),
  ).toBeLessThan(2);
  await overviewTrigger.click();
  const analytics = page.getByRole('dialog', { name: 'Thống kê ghi nhớ' });
  await expect(analytics.getByText('Sẵn sàng trước kỳ thi')).toBeVisible();
  await expect(analytics.getByText('Mức sẵn sàng theo domain')).toBeVisible();
  await expect(analytics.locator('[data-slot="chart"] .recharts-surface')).toHaveCount(5);
  await analytics.getByRole('button', { name: 'Đóng thống kê' }).click();
  await expect(analytics).toBeHidden();
  await page.locator('summary').filter({ hasText: 'đến giờ thi' }).click();
  await expect(picker).not.toHaveValue('');
  await expect(timezone).toContainText(zone);
  await page.locator('#exam-risk-review').click();
  const round = await page.evaluate(() => {
    return JSON.parse(localStorage.getItem('ccprac.v1.ccaf.learn'));
  });
  expect(round.memoryFilters).toEqual(['exam-risk']);
  await page.getByRole('button', { name: 'Xóa', exact: true }).click();
  await expect(page.locator('#main-slot .memory-tag')).not.toContainText('Cần ôn trước thi');
  const cleared = await page.evaluate(() => {
    return JSON.parse(localStorage.getItem('ccprac.v1.ccaf.learn'));
  });
  expect(cleared.memoryFilters).toEqual(['focus']);
  expect(cleared.examDeadline).toBeUndefined();
  expect(cleared.order).toEqual(round.order);
  expect(cleared.checked).toEqual(round.checked);
});

test('language preference and memory history update across tabs', async ({
  page,
  context,
  baseURL,
}) => {
  await page.goto(baseURL + 'ccaf/learn/');
  await waitForLearningSession(page);
  const tag = page.locator('#main-slot .memory-tag');
  await expect(tag).toContainText('Đúng 0');
  const other = await context.newPage();
  await other.goto(baseURL);
  await other.evaluate(() => {
    const session = JSON.parse(localStorage.getItem('ccprac.v1.ccaf.learn'));
    localStorage.setItem('ccprac.v1.lang', JSON.stringify('vi'));
    localStorage.setItem(
      'ccprac.memory.v1',
      JSON.stringify({
        schema: 'claude-cert-practice-memory',
        version: 1,
        events: [
          {
            id: 'cross-tab-memory-test',
            cert: 'ccaf',
            questionId: session.order[session.idx],
            correct: true,
            at: Date.now(),
            mode: 'learn',
          },
        ],
      }),
    );
  });
  await expect(tag).toContainText('Đúng 1');
  await expect(page.locator('#language-select')).toContainText('Tiếng Việt');
  await other.close();
});

test('memory overview covers the full certificate and leaves learning progress unchanged', async ({
  page,
  baseURL,
}) => {
  await page.goto(baseURL + 'ccaf/learn/');
  await waitForLearningSession(page);
  const { stored } = productionPractice(page);
  const before = await stored();
  const trigger = page.locator('#memory-overview');

  const loadedChartChunk = () =>
    page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .some((entry) => /MemoryOverviewCharts-[^/]+\.js$/.test(entry.name)),
    );

  expect(await loadedChartChunk()).toBe(false);
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Thống kê ghi nhớ' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('Dự báo ghi nhớ')).toBeVisible();
  await expect(dialog.getByText('Khối lượng ôn tập')).toBeVisible();
  await expect(dialog.locator('[data-slot="chart"] .recharts-surface')).toHaveCount(4);
  await expect.poll(loadedChartChunk).toBe(true);
  await expect(dialog.getByText('Phân bố mức ghi nhớ')).toBeVisible();
  await expect(dialog.getByText('Mức ghi nhớ theo domain')).toBeVisible();
  await expect(dialog.getByText('Sẵn sàng trước kỳ thi')).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  assert.deepEqual(await stored(), before);
});

test('question banks are loaded as independent hashed chunks on demand', async ({
  page,
  baseURL,
}) => {
  const requested = new Set<string>();
  const rawRequests: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    const match = path.match(/\/(ccaf|ccao|ccdf|ccap)-[\w-]+\.js$/);
    if (match) requested.add(match[1]);
    if (path.includes('/data/') && path.endsWith('.json')) rawRequests.push(path);
  });
  await page.goto(baseURL);
  await expect(page.locator('[data-cert="ccaf"]')).toBeVisible();
  expect([...requested]).toEqual([]);
  await page.locator('[data-cert="ccaf"]').click();
  await expect(page.locator('#main-slot .qcard')).toBeVisible();
  expect([...requested]).toEqual(['ccaf']);
  await page.locator('#btn-home').click();
  await page.locator('[data-cert="ccao"]').click();
  await expect(page.locator('#main-slot .qcard')).toBeVisible();
  expect([...requested].sort()).toEqual(['ccaf', 'ccao']);
  await page.locator('#btn-home').click();
  await page.locator('[data-cert="ccap"]').click();
  await expect(page.locator('#main-slot .qcard')).toBeVisible();
  expect([...requested].sort()).toEqual(['ccaf', 'ccao', 'ccap']);
  expect(rawRequests).toEqual([]);
});

test('a missing bank chunk can recover by reloading the current build', async ({
  page,
  baseURL,
}) => {
  const chunk = /\/ccdf-[\w-]+\.js$/;
  await page.route(chunk, (route) => route.abort());
  await page.goto(baseURL + 'ccdf/learn/');
  await expect(page.locator('#retry-bank')).toBeVisible();
  await page.unroute(chunk);
  await page.locator('#retry-bank').click();
  await expect(page.locator('#main-slot .qcard')).toBeVisible();
});

test('all static routes support direct navigation, refresh and browser history', async ({
  page,
  baseURL,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const cert of ['ccaf', 'ccao', 'ccdf', 'ccap']) {
    for (const mode of ['learn', 'exam']) {
      const url = baseURL + cert + '/' + mode + '/';
      const ready = page.locator(mode === 'learn' ? '#main-slot .qcard' : '#btn-start');
      expect((await page.goto(url))?.status()).toBe(200);
      await expect(ready).toBeVisible();
      await expect(page).toHaveURL(url);
      await expect(page).toHaveTitle(/Claude Cert Practice/);
      expect((await page.reload())?.status()).toBe(200);
      await expect(ready).toBeVisible();
    }
  }
  await page.goto(baseURL);
  await page.locator('[data-cert="ccdf"]').click();
  await expect(page.locator('#main-slot .qcard')).toBeVisible();
  await page.goBack();
  await expect(page.locator('[data-cert="ccdf"]')).toBeVisible();
  await page.goForward();
  await expect(page.locator('#main-slot .qcard')).toBeVisible();
  expect(errors).toEqual([]);
});

test('exam mobile navigation, flags and clearing answers persist safely', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(baseURL + 'ccaf/exam/');
  await page.locator('#btn-start').click();
  await expect(page.locator('#main-slot .qcard')).toBeVisible();
  await page.locator('[data-opt]').first().click();
  await expect(page.locator('#btn-clear-answer')).toBeEnabled();
  await page.locator('#btn-clear-answer').click();
  await expect(page.locator('#btn-clear-answer')).toBeDisabled();
  await page.locator('#btn-flag').click();
  await expect(page.locator('#btn-flag')).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.locator('#btn-flag')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#exam-map-open').click();
  const dialog = page.getByRole('dialog', { name: 'Điều hướng bài thi' });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('[data-go="0"]')).toHaveAttribute('data-flagged', 'true');
  await dialog.locator('[data-go="1"]').click();
  await expect(dialog).not.toBeVisible();
  await expect(page.locator('#btn-flag')).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#btn-prev').click();
  await expect(page.locator('#btn-flag')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#btn-submit')).toBeInViewport();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
});

test('learning focus layout keeps settings out of the reading area', async ({ page, baseURL }) => {
  await page.goto(baseURL + 'ccaf/learn/');
  await expect(page.locator('#main-slot .qcard')).toBeVisible();
  for (const width of [1920, 1366, 1100, 1024, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(page.locator('#header-actions')).toBeHidden();
    await expect(page.locator('#learn-filter')).toBeVisible();
    await page.locator('#settings-toggle').click();
    await expect(page.locator('#language-select')).toBeVisible();
    await expect(page.locator('#header-actions #memory-filter')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.locator('#header-actions')).toBeHidden();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  }
});

test('legacy appearance preferences cannot enable dark mode', async ({ page, baseURL }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.addInitScript(() => localStorage.setItem('ccprac.v1.theme', '"espresso"'));
  await page.goto(baseURL);
  await expect(page.locator('[data-cert="ccaf"]')).toBeVisible();
  await expect(page.locator('html')).toHaveCSS('color-scheme', /^(?:only light|light only)$/);
  await expect(page.locator('#theme-toggle')).toHaveCount(0);
  await page.locator('[data-cert="ccaf"]').click();
  await expect(page.locator('#main-slot .qcard')).toBeVisible();
  await expect(page.locator('#theme-toggle')).toHaveCount(0);
  await page.locator('[data-mode="exam"]').click();
  await page.locator('#btn-start').click();
  await expect(page.locator('#main-slot .qcard')).toBeVisible();
  await expect(page.locator('#theme-toggle')).toHaveCount(0);
  await expect(page.locator('html')).toHaveCSS('color-scheme', /^(?:only light|light only)$/);
});

test('compact toolbar and custom selects support keyboard and narrow screens', async ({
  page,
  baseURL,
}) => {
  await page.goto(baseURL + 'ccaf/learn/');
  await expect(page.locator('#main-slot .qcard')).toBeVisible();
  for (const width of [320, 390, 1024, 1100]) {
    await page.setViewportSize({ width, height: 844 });
    const header = await page.locator('.topbar').boundingBox();
    assert.ok(header && header.height <= (width < 1024 ? 120 : 72), 'Compact responsive toolbar');
    await page.locator('#settings-toggle').click();
    const language = page.getByRole('combobox', { name: 'Ngôn ngữ' });
    await language.focus();
    await language.press('ArrowDown');
    await expect(language).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Home');
    await page.keyboard.press('Enter');
    await expect(language).toContainText('English');
    await language.press('ArrowDown');
    await page.keyboard.press('Escape');
    await expect(language).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#header-actions')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#header-actions')).toBeHidden();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  }
  await page.locator('[data-mode="exam"]').click();
  await expect(page.getByRole('combobox', { name: 'Số câu' })).toBeVisible();
  await expect(page.locator('select')).toHaveCount(0);
});

test('large screens use dedicated desktop workspaces without horizontal overflow', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(baseURL);
  await expect(page.locator('.cert-card').first()).toBeVisible();
  await expect(page.locator('.cert-card').first()).toHaveCSS('display', 'grid');
  await page.locator('[data-cert="ccaf"]').click();
  const settings = page.locator('#header-actions');
  const question = page.locator('#main-slot .qcard');
  const navigator = page.locator('.side');
  for (const width of [1536, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(settings).toBeHidden();
    await expect(page.locator('#settings-toggle')).toBeVisible();
    const [left, center] = await Promise.all([navigator.boundingBox(), question.boundingBox()]);
    assert.ok(left && center && left.x + left.width < center.x, 'Two-column reading layout');
    await page.locator('#settings-toggle').click();
    await expect(page.getByRole('dialog', { name: 'Cài đặt ôn tập' })).toBeVisible();
    await expect(settings.getByRole('combobox', { name: 'Ngôn ngữ' })).toBeVisible();
    await expect(settings.locator('#question-count, #memory-filter')).toHaveCount(0);
    await expect(settings.locator('#topic-filter')).toHaveCount(0);
    await page.getByRole('button', { name: 'Xong', exact: true }).click();
    await expect(settings).toBeHidden();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(settings).toBeHidden();
  await expect(page.locator('#settings-toggle')).toBeVisible();
  await page.setViewportSize({ width: 1536, height: 900 });
  await page.locator('[data-mode="exam"]').click();
  const domains = await page.locator('#exam-setup-domains').boundingBox();
  const summary = await page.locator('#exam-setup-summary').boundingBox();
  assert.ok(domains && summary && domains.x + domains.width < summary.x);
  await page.locator('#btn-start').click();
  await expect(page.locator('#exam-desktop-overview')).toBeVisible();
  await page.getByRole('button', { name: 'Đến câu chưa làm' }).click();
  await expect(page.locator('[aria-current="step"]')).toHaveAttribute('data-go', '1');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('#exam-desktop-overview')).toBeHidden();
  await expect(page.locator('#exam-map-open')).toBeVisible();
});

test('select overlays do not resize their containers and dialogs fit every target viewport', async ({
  page,
  baseURL,
}) => {
  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 1366, height: 768 },
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 },
    { width: 390, height: 844 },
    { width: 320, height: 568 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto(baseURL + 'ccaf/learn/');
    await expect(page.locator('#main-slot .qcard')).toBeVisible();
    const panel = page.locator('#header-actions');
    await page.locator('#settings-toggle').click();
    await expect(panel).toBeVisible();
    await expect(page.locator('html')).toHaveCSS('overflow-y', 'hidden');
    const trigger = panel.getByRole('combobox', { name: 'Ngôn ngữ' });
    await expect(trigger).toBeVisible();
    const before = await panel.boundingBox();
    await trigger.click();
    const popup = page.getByRole('listbox', { name: 'Ngôn ngữ' });
    await expect(popup).toBeVisible();
    await expect(page.locator('dialog[data-select-popup]')).toBeVisible();
    await expect(page.locator('html')).toHaveCSS('overflow-y', 'hidden');
    const scrollBefore = await page.evaluate(() => window.scrollY);
    await page.mouse.move(2, 2);
    await page.mouse.wheel(0, 600);
    assert.equal(await page.evaluate(() => window.scrollY), scrollBefore);
    const after = await panel.boundingBox();
    const bounds = await popup.boundingBox();
    assert.ok(
      before &&
        after &&
        Math.abs(before.height - after.height) < 1 &&
        Math.abs(before.width - after.width) < 1,
      'Opening Select must not resize settings',
    );
    assert.ok(
      bounds &&
        bounds.x >= 0 &&
        bounds.y >= 0 &&
        bounds.x + bounds.width <= viewport.width &&
        bounds.y + bounds.height <= viewport.height,
      'Select must stay inside viewport',
    );
    assert.ok(
      await panel.evaluate((element) => element.scrollWidth <= element.clientWidth),
      'Settings must not scroll horizontally',
    );
    await page.keyboard.press('Escape');
    await expect(popup).toHaveCount(0);
    await expect(page.locator('html')).toHaveCSS('overflow-y', 'hidden');
    await expect(trigger).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(page.locator('html')).not.toHaveCSS('overflow-y', 'hidden');
    await expect(page.locator('#settings-toggle')).toBeFocused();
    await page.goto(baseURL + 'ccaf/exam/');
    await page.locator('#btn-start, #btn-submit').first().waitFor();
    if (await page.locator('#btn-start').isVisible()) await page.locator('#btn-start').click();
    await expect(page.locator('#main-slot .qcard')).toBeVisible();
    await page.locator('#btn-submit').click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toBeVisible();
    assert.ok(
      await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth),
      'Dialog must not scroll horizontally',
    );
    const dialogBounds = await dialog.boundingBox();
    assert.ok(
      dialogBounds &&
        dialogBounds.x >= 0 &&
        dialogBounds.y >= 0 &&
        dialogBounds.x + dialogBounds.width <= viewport.width &&
        dialogBounds.y + dialogBounds.height <= viewport.height,
      'Dialog must stay inside viewport',
    );
    await expect(dialog.locator('[data-x="0"]')).toBeInViewport();
    await expect(dialog.locator('[data-x="1"]')).toBeInViewport();
    await dialog.locator('[data-x="0"]').click();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  }
});

test('active controls are visually distinct and expose their state', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1536, height: 900 });
  await page.goto(baseURL + 'ccaf/learn/');
  await page.locator('#settings-toggle').click();
  await expect(page.locator('#header-actions')).toBeVisible();
  const learn = page.locator('[data-mode="learn"]');
  const exam = page.locator('[data-mode="exam"]');
  await expect(learn).toHaveAttribute('aria-current', 'page');
  const activeColor = await learn.evaluate((el) => getComputedStyle(el).backgroundColor);
  const inactiveColor = await exam.evaluate((el) => getComputedStyle(el).backgroundColor);
  assert.notEqual(activeColor, inactiveColor);
  const language = page.getByRole('combobox', { name: 'Ngôn ngữ' });
  await language.click();
  await page.getByRole('option', { name: 'Tiếng Việt', exact: true }).click();
  await expect(language).toContainText('Tiếng Việt');
  await language.click();
  await expect(page.getByRole('option', { name: 'Tiếng Việt', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Xong', exact: true }).click();
  const first = page.locator('#main-slot [data-opt]').first();
  const before = await first.boundingBox();
  await first.click();
  await expect(first).toHaveAttribute('aria-pressed', 'true');
  await expect(first.getByText('Đã chọn', { exact: true })).toHaveCount(0);
  await expect(first.locator('.mark')).toHaveCSS('background-color', activeColor);
  const after = await first.boundingBox();
  assert.ok(before && after && Math.abs(before.height - after.height) < 1);
  await expect(page.locator('[aria-current="step"]')).toHaveCSS('background-color', activeColor);
  await page.locator('#learn-filter').click();
  await expect(page.getByRole('dialog', { name: 'Lọc câu hỏi' })).toBeVisible();
  await expect(page.locator('#learn-filter')).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await page.locator('#btn-reveal').click();
  await expect(page.locator('#btn-reveal')).toHaveAttribute('aria-pressed', 'true');
  await exam.click();
  const domain = page.locator('.exam-domain-option').first();
  const checkbox = domain.getByRole('checkbox');
  await expect(checkbox).toBeChecked();
  const checkedColor = await domain.evaluate((el) => getComputedStyle(el).backgroundColor);
  await checkbox.uncheck();
  assert.notEqual(
    await domain.evaluate((el) => getComputedStyle(el).backgroundColor),
    checkedColor,
  );
  await checkbox.check();
  await page.locator('#btn-start').click();
  await page.locator('#btn-flag').click();
  await expect(page.locator('#btn-flag')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#btn-submit').click();
  await page.locator('#modal-root [data-x="1"]').click();
  await page.locator('#btn-review-all').click();
  await expect(page.locator('[data-review-filter="all"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[aria-current="step"]')).toHaveCount(1);
});

test('certificate identity drives all primary controls across tracks', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  for (const cert of ['ccaf', 'ccao', 'ccdf', 'ccap']) {
    await page.goto(baseURL + cert + '/learn/');
    await expect(page.locator('#main-slot .qcard')).toBeVisible();
    const badge = page.locator('.topbar .badge');
    const primary = await badge.evaluate((el) => getComputedStyle(el).backgroundColor);
    await expect(page.locator('[data-mode="learn"]')).toHaveCSS('background-color', primary);
    await expect(page.locator('[aria-current="step"]')).toHaveCSS('background-color', primary);
    const question = page.locator('#main-slot .qcard');
    await expect(question).toHaveCSS('overflow-y', 'visible');
    await expect(page.locator('#btn-check')).toBeVisible();
    const bounds = await question.boundingBox();
    assert.ok(bounds && bounds.width >= 1280 * 0.72, 'Laptop prioritizes question width');
    assert.ok(
      await question.evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
      'Question content must not have a nested scrollbar',
    );
    const option = question.locator('[data-opt]').first();
    await option.click();
    await expect(option.getByText('Đã chọn', { exact: true })).toHaveCount(0);
    await expect(option).toHaveAttribute('aria-pressed', 'true');
    await expect(question.locator('.right, .wrong')).toHaveCount(0);
    await expect(option.locator('.mark')).toHaveCSS('background-color', primary);
    await page.locator('#btn-reveal').click();
    const correct = question.locator('.right').first();
    await expect(correct.getByText('Đáp án đúng', { exact: true })).toBeVisible();
    // Wait for the CSS color transition to finish, not just for the result label.
    const correctMark = correct.locator('.mark');
    await expect(correctMark).toHaveCSS('background-color', 'rgb(21, 128, 61)');
    await expect(correctMark).not.toHaveCSS('background-color', primary);
  }
});

test('laptop reading uses document scrolling and a broad question column in both modes', async ({
  page,
  baseURL,
}) => {
  for (const viewport of [
    { width: 1200, height: 700 },
    { width: 1280, height: 720 },
    { width: 1366, height: 768 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto(baseURL + 'ccaf/learn/');
    await expect(page.locator('#settings-toggle')).toBeVisible();
    await expect(page.locator('#header-actions')).toBeHidden();
    const question = page.locator('#main-slot .qcard');
    await expect(question).toBeVisible();
    await expect(question).toHaveCSS('overflow-y', 'visible');
    const bounds = await question.boundingBox();
    assert.ok(bounds && bounds.width >= viewport.width * 0.72);
    await question.locator('[data-opt]').last().scrollIntoViewIfNeeded();
    await expect(question.locator('[data-opt]').last()).toBeInViewport();
    assert.equal(await question.evaluate((el) => el.scrollTop), 0);
    await page.locator('[data-mode="exam"]').click();
    await page.locator('#btn-start, #btn-submit').first().waitFor();
    if (await page.locator('#btn-start').isVisible()) await page.locator('#btn-start').click();
    await expect(question).toBeVisible();
    await expect(question).toHaveCSS('overflow-y', 'visible');
    const examBounds = await question.boundingBox();
    assert.ok(examBounds && examBounds.width >= viewport.width * 0.72);
    await question.locator('[data-opt]').last().scrollIntoViewIfNeeded();
    await expect(question.locator('[data-opt]').last()).toBeInViewport();
    assert.equal(await question.evaluate((el) => el.scrollTop), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  }
});

test('question navigator is minimal and settings dialog exposes icon actions', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(baseURL + 'ccaf/learn/');
  await expect(page.locator('#main-slot .qcard')).toBeVisible();
  const navigator = page.locator('.side');
  await expect(navigator.locator('.legend, .mb, #side-count')).toHaveCount(0);
  const current = navigator.locator('[aria-current="step"]');
  await expect(current).toHaveCSS('font-weight', '700');
  await expect(navigator.locator('[data-go="1"]')).toHaveCSS('font-weight', '400');
  await navigator.locator('[data-go="1"]').click();
  await expect(current).toHaveAttribute('data-go', '1');
  await expect(navigator.locator('[data-go="0"]')).toHaveCSS('font-weight', '400');
  const toolbar = page.locator('#header-actions');
  await expect(toolbar).toBeHidden();
  await page.locator('#settings-toggle').click();
  await expect(toolbar.locator('#topic-filter, #memory-filter, #question-count')).toHaveCount(0);
  await expect(toolbar.getByRole('button', { name: 'Theo đề gốc' })).toBeVisible();
  await expect(toolbar.getByRole('button', { name: 'Ngẫu nhiên' })).toBeVisible();
  await expect(toolbar.locator('#btn-reset')).toHaveCount(0);
  await expect(
    toolbar.locator('#btn-reveal, #btn-reshuffle, #btn-retry, #memory-new-round'),
  ).toHaveCount(0);
  const header = await page.locator('.topbar').boundingBox();
  assert.ok(header && header.height <= 72, 'Desktop toolbar remains compact');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await page.getByRole('button', { name: 'Xong', exact: true }).click();
  for (const width of [1366, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(toolbar).toBeHidden();
    await expect(page.locator('#btn-reveal')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Trộn lại thứ tự' })).toBeEnabled();
    await expect(page.locator('#btn-reset')).toBeVisible();
    await expect(page.locator('#btn-retry')).toBeDisabled();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  }
});

test('quick new round action confirms destructive reset and restores background access', async ({
  page,
  baseURL,
}) => {
  await page.goto(baseURL + 'ccaf/learn/');
  await page.locator('#main-slot [data-opt]').first().click();
  await page.locator('#btn-reset').click();
  await expect(page.locator('#header-actions')).toBeHidden();
  const confirm = page.getByRole('alertdialog');
  await expect(confirm).toBeVisible();
  await confirm.getByRole('button', { name: 'Hủy' }).click();
  await expect(confirm).toBeHidden();
  await expect(page.locator('#main-slot [data-opt][aria-pressed="true"]')).toHaveCount(1);
  await page.locator('#btn-reset').click();
  await confirm.getByRole('button', { name: 'Bắt đầu lượt mới', exact: true }).click();
  await expect(confirm).toBeHidden();
  await expect(page.locator('#main-slot [data-opt][aria-pressed="true"]')).toHaveCount(0);
});

test('combined multi-select filters preserve progress and apply union within each group', async ({
  page,
  baseURL,
}) => {
  const { snapshot, first } = await seedBackupRound(page, baseURL);
  await page.goto(baseURL + 'ccaf/learn/');
  const navigator = page.locator('.side');
  const trigger = navigator.getByRole('button', { name: 'Lọc câu hỏi' });
  const popup = page.getByRole('dialog', { name: 'Lọc câu hỏi' });
  const nodes = navigator.locator('[data-go]');
  const questions: Question[] = JSON.parse(
    readFileSync(new URL('../../data/ccaf.json', import.meta.url), 'utf8'),
  ).qs;
  const { stored } = productionPractice(page);
  const selectedTopics = ['d1', 'd2'];

  await expect(nodes).toHaveCount(snapshot.order.length);
  for (const viewport of [
    { width: 1366, height: 768 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await trigger.click();
    await expect(popup).toBeVisible();
    await expect(page.locator('html')).toHaveCSS('overflow-y', 'hidden');
    await popup.getByRole('button', { name: /^D1 ·/ }).click();
    await popup.getByRole('button', { name: /^D2 ·/ }).click();
    const newTag = popup.getByRole('button', { name: /^Chưa học/ });
    const wrongTag = popup.getByRole('button', { name: /^Chưa nhớ \(/ });
    const matchingCount = questions.filter(
      (question) => selectedTopics.includes(question.topic) && question.id !== first.id,
    ).length;

    await expect(newTag.locator('[data-filter-count]')).toHaveText(String(matchingCount));
    await expect(wrongTag.locator('[data-filter-count]')).toHaveText('0');
    await newTag.click();
    await wrongTag.click();
    await expect(popup.getByRole('checkbox')).toHaveCount(0);
    await expect(popup.getByRole('button', { name: /^D2 ·/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(nodes).toHaveCount((await stored()).order.length);
    await popup.getByRole('button', { name: 'Áp dụng' }).click();
    const expectedIds = questions
      .filter((question) => selectedTopics.includes(question.topic) && question.id !== first.id)
      .map((question) => question.id);

    await expect(nodes).toHaveCount(expectedIds.length);
    const filtered = await stored();

    assert.deepEqual(filtered.domains, selectedTopics);
    assert.deepEqual(filtered.memoryFilters, ['new', 'weak']);
    assert.deepEqual(filtered.order, expectedIds);
    assert.deepEqual(filtered.ans, snapshot.ans);
    assert.deepEqual(filtered.checked, snapshot.checked);
    await expect(trigger).toBeFocused();
    await expect(page.locator('html')).not.toHaveCSS('overflow-y', 'hidden');
    await trigger.click();
    await expect(popup.getByRole('button', { name: /^D1 ·/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await popup.getByRole('button', { name: 'Xóa bộ lọc' }).click();
    await page.keyboard.press('Escape');
    await expect(nodes).toHaveCount(expectedIds.length);
    await trigger.click();
    await popup.getByRole('button', { name: 'Xóa bộ lọc' }).click();
    await popup.getByRole('button', { name: 'Áp dụng' }).click();
    await expect(nodes).toHaveCount(questions.length);
  }
});
