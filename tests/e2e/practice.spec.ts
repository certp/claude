import * as ledger from '#/memory/ledger.ts';

const api = ledger;
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import { test, expect, type Locator, type Page } from '@playwright/test';

import { CERTS } from '#/catalog/certificates.ts';
import { resolveChoiceReferences } from '#/catalog/question-format.ts';

import { readAuditQuestions, readRecords } from '../source-bank.ts';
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
const expected = api.validateMemoryLedger(v1).events;

async function mixedThemeColor(page: Page, accent: string, percent: number, base = '#fdfcfb') {
  return page.evaluate(
    ({ accent, percent, base }) => {
      const probe = document.createElement('span');
      probe.style.color = `color-mix(in srgb, ${accent} ${percent}%, ${base})`;
      document.body.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();

      return color;
    },
    { accent, percent, base },
  );
}

async function surfacePixels(surface: Locator) {
  let digest = '';
  await expect
    .poll(async () => {
      // Sample the ready host and its current bitmap in one browser evaluation.
      // A language transition may replace the canvas between separate locator calls.
      digest = await surface.evaluateAll(async (hosts) => {
        if (hosts.length !== 1) return '';
        const host = hosts[0];
        const canvas = host.querySelector('canvas');
        const width = Math.floor(host.getBoundingClientRect().width);
        if (
          host.getAttribute('data-surface-status') !== 'ready' ||
          !canvas ||
          !canvas.width ||
          !canvas.height ||
          Number(canvas.dataset.renderWidth) !== Math.min(width, 4096) ||
          host.textContent !== ''
        )
          return '';
        const context = canvas.getContext('2d');
        if (!context) return '';
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
        if (!pixels.some((value, index) => index % 4 === 3 && value !== 0)) return '';
        const bytes = new TextEncoder().encode(canvas.toDataURL());
        const hash = await crypto.subtle.digest('SHA-256', bytes);

        return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join(
          '',
        );
      });

      return digest.length;
    })
    .toBe(64);

  return digest;
}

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
  const questions = readAuditQuestions('ccaf');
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

test('learning progress stays compact on desktop and mobile', async ({ page, baseURL }) => {
  await page.goto(baseURL + 'ccaf/learn/');
  const panel = page.locator('#main-slot .stats');
  await expect(panel).toHaveCount(1);
  for (const width of [320, 390, 393, 767, 768, 834, 1023, 1024, 1194, 1366, 1920]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(panel.locator('#memory-overview')).toBeVisible();
    await expect
      .poll(() => panel.evaluate((element) => element.scrollWidth <= element.clientWidth))
      .toBe(true);
    await expect
      .poll(async () => (await panel.boundingBox())?.height ?? Infinity)
      .toBeLessThanOrEqual(width >= 1200 ? 62 : 100);
    if (width >= 768 && width < 1024) {
      await expect(page.locator('.side')).toHaveCount(0);
      await expect(panel.locator('#learn-filter')).toBeVisible();
      await expect(page.locator('#learn-map-open')).toBeVisible();
      await expect(page.locator('#btn-reshuffle')).toBeHidden();
      await expect
        .poll(async () => (await panel.boundingBox())?.height ?? Infinity)
        .toBeLessThanOrEqual(56);
      await expect
        .poll(async () => (await page.locator('.topbar').boundingBox())?.height ?? Infinity)
        .toBeLessThanOrEqual(72);
      await expect
        .poll(async () => (await page.locator('.qtext').boundingBox())?.y ?? Infinity)
        .toBeLessThanOrEqual(220);
      for (const action of [
        panel.locator('#learn-filter'),
        panel.locator('#exam-deadline-trigger'),
        panel.locator('#memory-overview'),
      ]) {
        await expect
          .poll(async () => (await action.boundingBox())?.height ?? 0)
          .toBeGreaterThanOrEqual(44);
      }
      const previous = page.locator('#btn-prev');
      const navigator = page.locator('#learn-map-open');
      const check = page.locator('#btn-check');
      await expect(previous.getByText('Câu trước')).toHaveCSS('position', 'absolute');
      await expect(check.locator('.kbd')).toBeHidden();
      await expect(check).toBeDisabled();
      await expect(check).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
      await expect(previous).toHaveCSS('width', '44px');
      await expect(previous).toHaveCSS('height', '44px');
      await expect
        .poll(async () => {
          const [back, map, primary] = await Promise.all([
            previous.boundingBox(),
            navigator.boundingBox(),
            check.boundingBox(),
          ]);

          return (
            !!back &&
            !!map &&
            !!primary &&
            map.x - back.x - back.width <= 12 &&
            primary.x > map.x + map.width
          );
        })
        .toBe(true);
    } else if (width >= 1024) {
      await expect(page.locator('.side #learn-filter')).toBeVisible();
      await expect(page.locator('#learn-map-open')).toHaveCount(0);
    }
    if (width < 768) {
      const question = page.locator('#main-slot .qcard');
      await expect(question.locator('.qtext')).toBeVisible();
      const background = await question.evaluate(
        (element) => getComputedStyle(element).backgroundColor,
      );
      await expect(panel).not.toHaveCSS('background-color', background);
      const filter = panel.getByRole('button', { name: 'Lọc câu hỏi' });
      const deadline = panel.locator('#exam-deadline-trigger');
      const statistics = panel.locator('#memory-overview');
      await expect(filter).toHaveText('Tất cả câu hỏi');
      await expect(filter).toHaveAttribute('data-slot', 'button');
      await expect(filter).toHaveAttribute('aria-haspopup', 'dialog');
      for (const action of [filter, deadline, statistics]) {
        await expect(action).not.toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
        await expect
          .poll(async () => (await action.boundingBox())?.height ?? 0)
          .toBeGreaterThanOrEqual(44);
      }
      const track = panel.locator('[data-slot="progress-track"]');
      await expect(track).toHaveCSS('height', '8px');
      await expect
        .poll(async () => {
          const progress = await track.boundingBox();
          const action = await filter.boundingBox();

          return !!progress && !!action && progress.y + progress.height <= action.y;
        })
        .toBe(true);
      await expect(question.locator('[data-opt]').first()).not.toHaveCSS(
        'background-color',
        background,
      );
      await expect(page.locator('#learn-map-open')).toBeVisible();
      await expect(page.locator('#btn-check')).toBeDisabled();
      await expect(page.locator('#btn-check')).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
      await expect
        .poll(async () => (await page.locator('.topbar').boundingBox())?.height ?? Infinity)
        .toBeLessThanOrEqual(72);
      await expect
        .poll(async () => (await question.locator('.qtext').boundingBox())?.y ?? Infinity)
        .toBeLessThanOrEqual(220)
        .catch(async (error) => {
          const measurements = await page.evaluate(() =>
            ['.topbar', '.stats', '.qhead', '.qtext'].map((selector) => {
              const rect = document.querySelector(selector)?.getBoundingClientRect();

              return Math.round(rect ? (selector === '.qtext' ? rect.y : rect.height) : -1);
            }),
          );
          console.log('E2E_LAYOUT ' + [width, ...measurements].join(' '));
          throw error;
        });
    }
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
    '500',
    'Question stem uses the reading-first medium weight',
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
  await page.locator('#learn-map-open').click();
  const drawer = page.locator('[data-slot="drawer-popup"]');
  await expect(drawer.locator('#map-slot')).toBeVisible();
  const handle = drawer.locator('[data-slot="drawer-swipe-handle"]');
  await expect(handle).toBeVisible();
  await expect.poll(async () => (await drawer.boundingBox())?.y ?? 0).toBeGreaterThan(200);
  await expect.poll(async () => (await drawer.boundingBox())?.y ?? Infinity).toBeLessThan(450);
  // The opening transition can enter the expected range before the handle stops moving.
  // Wait for the actual snap point and a stable pointer target, especially on Firefox.
  await expect
    .poll(() =>
      drawer.evaluate((element) => element.getAnimations().every((a) => a.playState !== 'running')),
    )
    .toBe(true);
  await handle.hover();
  const bounds = await handle.boundingBox();
  assert.ok(bounds);
  const x = bounds.x + bounds.width / 2;
  const y = bounds.y + bounds.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  try {
    await page.mouse.move(x, (y + 32) / 2, { steps: 6 });
    await expect(drawer).toHaveAttribute('data-swiping', '');
    await page.mouse.move(x, 32, { steps: 6 });
  } finally {
    await page.mouse.up();
  }
  await expect(drawer).toHaveAttribute('data-expanded', '');
  await expect.poll(async () => (await drawer.boundingBox())?.y ?? Infinity).toBeLessThan(40);
  await page.keyboard.press('Escape');
  await expect(page.locator('#map-slot')).toBeHidden();
  await expect(page.locator('#learn-map-open')).toBeFocused();
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    'Practice has no horizontal overflow on mobile',
  );
  await page.setViewportSize(originalViewport);
  await page.locator('#settings-toggle').click();
  await expect(page.locator('#question-count')).toHaveCount(0);
  await page.locator('[data-order="rnd"]').click();
  await page.getByRole('button', { name: 'Xong', exact: true }).click();
  const questions = readAuditQuestions('ccaf');
  const byQuestion = new Map(questions.map((q) => [q.id, q]));
  const initial = await stored();
  assert.equal(initial.order.length, questions.length);
  const first = byQuestion.get(initial.order[0]);
  const check = page.locator('#btn-check');
  const previous = page.locator('#btn-prev');
  await expect(check).toBeDisabled();
  await expect(previous).toBeDisabled();
  const disabledBackground = await mixedThemeColor(page, '#6d28d9', 5);
  for (const button of [check, previous]) {
    await expect(button).toHaveCSS('opacity', '1');
    await expect(button).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
  }
  await expect(previous).toHaveCSS('color', 'rgb(82, 82, 91)');
  await expect(previous).toHaveCSS('background-color', disabledBackground);
  await expect(check).toHaveCSS('color', 'rgb(109, 40, 217)');
  await expect(check).toHaveCSS(
    'background-color',
    await mixedThemeColor(page, '#6d28d9', 12, 'white'),
  );
  for (const k of first.a) await page.locator('#main-slot [data-opt="' + k + '"]').click();
  await expect(check).toBeEnabled();
  await expect(check).toHaveCSS('color', 'rgb(250, 250, 250)');
  await expect(check).toHaveCSS('background-color', 'rgb(109, 40, 217)');
  await check.click();
  await page.locator('#btn-next').waitFor();
  assert.equal(
    await page.locator('#btn-check').count(),
    0,
    'checked answer cannot be counted twice',
  );
  await page.locator('#btn-next').click();
  await expect(previous).toBeEnabled();
  await expect(previous).toHaveCSS('color', 'rgb(24, 24, 27)');
  await expect(previous).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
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

test('incorrect learning question can be retried without losing its history', async ({
  page,
  baseURL,
}) => {
  const questions = readAuditQuestions('ccaf');
  const first = questions.find((q) => q.a.length > 1)!;
  const next = questions.find((q) => q.id !== first.id)!;
  const snapshot = {
    order: [first.id, next.id],
    idx: 0,
    ans: { [next.id]: next.a },
    checked: { [next.id]: true },
    shuffle: false,
    optionOrders: null,
  };
  await page.goto(baseURL);
  await page.evaluate((state) => {
    localStorage.setItem('ccprac.v1.ccaf.learn', JSON.stringify(state));
  }, snapshot);
  await page.goto(baseURL + 'ccaf/learn/');
  const retry = page.locator('#btn-retry-question');
  const check = page.locator('#btn-check');
  const feedback = page.locator('#main-slot .feedback');

  const stored = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('ccprac.v1.ccaf.learn') ?? 'null'));

  const memory = async () =>
    api.validateMemoryLedger(
      await page.evaluate(() => JSON.parse(localStorage.getItem('ccprac.memory.v1') ?? 'null')),
    ).events;

  await expect(retry).toHaveCount(0);
  await expect(check).toBeDisabled();
  const partial = page.locator('#main-slot [data-opt="' + first.a[0] + '"]');
  await partial.click();
  await expect(check).toBeEnabled();
  await partial.click();
  await expect(check).toBeDisabled();
  await partial.click();
  await expect(check).toBeEnabled();
  await check.click();
  await expect(feedback).toHaveClass(/\bko\b/);
  await expect(retry).toBeVisible();
  await expect(retry).toHaveCSS('color', 'rgb(109, 40, 217)');
  await expect(retry).toHaveCSS(
    'background-color',
    await mixedThemeColor(page, '#6d28d9', 12, 'white'),
  );
  for (const width of [320, 389, 390, 430, 767, 768, 834, 1023, 1024, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(retry).toBeVisible();
    await expect
      .poll(
        () =>
          page.locator('.qfoot').evaluate((element) => element.scrollWidth <= element.clientWidth),
        { message: `Learning footer fits at ${width}px` },
      )
      .toBe(true);
  }
  await expect
    .poll(async () => {
      const [back, again, next] = await Promise.all([
        page.locator('#btn-prev').boundingBox(),
        retry.boundingBox(),
        page.locator('#btn-next').boundingBox(),
      ]);

      return (
        !!back &&
        !!again &&
        !!next &&
        again.x - back.x - back.width > 12 &&
        next.x - again.x - again.width <= 12 &&
        Math.abs(next.y - again.y) <= 1
      );
    })
    .toBe(true);
  const history = await memory();
  expect(history).toHaveLength(1);
  expect(history[0].correct).toBe(false);
  await retry.click();
  await expect(check).toBeDisabled();
  await expect(feedback).toHaveCount(0);
  await expect(retry).toHaveCount(0);
  await expect(page.locator('#main-slot [data-opt][aria-pressed="true"]')).toHaveCount(0);
  expect(await stored()).toMatchObject(snapshot);
  expect(await memory()).toEqual(history);

  await page.reload();
  await expect(check).toBeDisabled();
  await expect(retry).toHaveCount(0);
  for (const k of first.a) await page.locator('#main-slot [data-opt="' + k + '"]').click();
  await check.click();
  await expect(feedback).toHaveClass(/\bok\b/);
  await expect(retry).toHaveCount(0);
  expect((await memory()).map((e) => e.correct)).toEqual([false, true]);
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
  page.on('pageerror', (error) => {
    pageErrors.push(error.message);
    // Emit fixed categories only; messages and stacks may contain private bank data.
    const resizeError =
      error.message === 'ResizeObserver loop limit exceeded' ||
      error.message === 'ResizeObserver loop completed with undelivered notifications.';
    const categories: Record<string, string> = {
      TypeError: 'type-error',
      ReferenceError: 'reference-error',
      AbortError: 'abort-error',
      InvalidStateError: 'invalid-state',
    };
    const category = resizeError ? 'resize-observer' : (categories[error.name] ?? 'other');
    console.log('E2E_PAGE_ERROR ' + category);
  });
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
  const backupPolicy = page.locator('#backup-policy');
  await expect(
    backupPolicy.getByRole('button', { name: 'Giữ dữ liệu thiết bị này (mặc định)' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#memory-transfer-action').click();
  await page.locator('#memory-message').filter({ hasText: 'giữ 1 mục' }).waitFor();
  assert.deepEqual(await stored(), snapshot);
  await page.locator('#memory-import').click();
  await page.locator('#memory-text').fill(JSON.stringify(full));
  const restorePolicy = backupPolicy.getByRole('button', { name: 'Ưu tiên dữ liệu từ backup' });
  await restorePolicy.click();
  await expect(restorePolicy).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#memory-transfer-action').click();
  await page.locator('#memory-message').filter({ hasText: 'Khôi phục 1 mục' }).waitFor();
  assert.equal((await stored()).idx, 0);
  await enter('ccaf');
  await expect(page.locator('#question-language-select')).toContainText('Tiếng Việt');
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
  const selectAll = page.locator('#exam-select-all');
  if (await selectAll.isVisible()) await selectAll.click();
  await page.locator('#exam-clear-all').click();
  await expect(page.locator('#btn-start')).toBeDisabled();
  await page.locator('[data-exam-domain="d2"]').click();
  await page.locator('[data-exam-size="10"]').click();
  await expect(page.locator('[data-domain-quota="d2"]')).toHaveText('10');
  await expect(page.locator('[data-domain-quota="d1"]')).toHaveText('0');
  await expect(page.locator('#btn-start')).toHaveText(/Bắt đầu thi · 10 câu/);
  await page.reload();
  await expect(page.locator('[data-exam-domain="d2"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-exam-size="10"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-domain-quota="d2"]')).toHaveText('10');
  await selectAll.click();
  await expect(page.locator('#btn-start')).toBeEnabled();
  await expect(page.locator('[data-exam-domain="d1"]')).toHaveAttribute('aria-pressed', 'true');
  await home();
  assert.deepEqual(pageErrors, [], 'No uncaught application errors');
});

for (const width of [390, 1366]) {
  test(`submitted exam scrolls to the selected review question at ${width}px`, async ({
    page,
    baseURL,
  }) => {
    await page.goto(baseURL + 'ccaf/exam/');
    await page.locator('[data-exam-size="10"]').click();
    await page.locator('#btn-start').click();
    await expect(page.locator('#main-slot .qcard')).toBeVisible();
    await page.locator('#main-slot [data-opt]').first().click();
    await page.locator('#btn-submit').click();
    await page.locator('#modal-root [data-x="1"]').click();
    await expect(page.locator('#btn-retake')).toBeVisible();

    // The encrypted reader resolves after selection. Check the actual question header,
    // not just that a review container exists somewhere below the domain summary.
    const review = page.locator('#exam-review');
    const questionNumber = review.locator('.qnum');
    await page.setViewportSize({ width, height: 844 });
    for (const index of [0, 1, 0]) {
      if (width < 1024) await page.locator('.side .map-toggle').click();
      await page.locator('.side [data-go="' + index + '"]').click();
      await expect(questionNumber).toHaveText('Câu ' + (index + 1));
      await expect(review.locator('[data-reading-frame]')).toHaveAttribute(
        'data-reading-status',
        'ready',
      );
      await expect(page.locator('html')).not.toHaveAttribute('data-reading-transition', '');
      await expect(questionNumber).toBeInViewport({ ratio: 1 });
      await expect
        .poll(async () => {
          const [question, header] = await Promise.all([
            questionNumber.boundingBox(),
            page.locator('.topbar').boundingBox(),
          ]);

          return !!question && !!header && question.y >= header.y + header.height;
        })
        .toBe(true);
    }
  });
}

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
  const deadlineTrigger = page.locator('#exam-deadline-trigger');
  await deadlineTrigger.click();
  const picker = page.locator('[data-slot="date-time-picker"]');
  await expect(
    picker.locator('input[type="datetime-local"], input[type="date"], input[type="time"]'),
  ).toHaveCount(0);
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
    const day = picker.locator('button[data-day="' + local.slice(0, 10) + '"]');
    if (!(await day.isVisible())) await picker.locator('.rdp-button_next').click();
    await expect(day).toBeVisible();
    await day.click();
    await picker.getByRole('button', { name: 'Giờ ' + local.slice(11, 13), exact: true }).click();
    await picker.getByRole('button', { name: 'Phút ' + local.slice(14, 16), exact: true }).click();
    await expect(timezone).toContainText(zone);
    await expect(timezone).toContainText(/UTC[+-]\d{2}:\d{2}/);
    await save.click();
    await expect(page.getByRole('dialog', { name: 'Thời điểm thi' })).toBeHidden();
    await expect(page.locator('#main-slot .memory-tag')).toContainText(expected);
    if (hours === 1) await deadlineTrigger.click();
  }
  await page.reload();
  await expect(page.locator('#main-slot .memory-tag')).toContainText('Cần ôn trước thi');
  const countdown = deadlineTrigger;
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
  await deadlineTrigger.click();
  await expect(picker).toBeVisible();
  await expect(timezone).toContainText(zone);
  await expect(page.locator('#exam-risk-review')).toHaveCount(0);
  await page.getByRole('button', { name: 'Hủy', exact: true }).click();
  await page.locator('#learn-filter').click();
  const filters = page.getByRole('dialog', { name: 'Lọc câu hỏi' });
  await filters.getByRole('button', { name: /^Cần ôn trước thi/ }).click();
  await filters.getByRole('button', { name: 'Áp dụng', exact: true }).click();
  const round = await page.evaluate(() => {
    return JSON.parse(localStorage.getItem('ccprac.v1.ccaf.learn'));
  });
  expect(round.memoryFilters).toEqual(['exam-risk']);
  await deadlineTrigger.click();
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
  await expect(page.locator('#question-language-select')).toContainText('Tiếng Việt');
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

test('question banks load only the selected language packs', async ({ page, baseURL }) => {
  await page.context().addCookies([{ name: 'e2e-bank-test', value: randomUUID(), url: baseURL! }]);

  async function requestedPaths(): Promise<string[]> {
    const response = await page.request.get(baseURL + '__e2e_bank_requests');
    expect(response.ok()).toBe(true);
    return response.json();
  }

  async function requestedBanks() {
    return (await requestedPaths())
      .flatMap((path) => path.match(/\/_?(ccaf|ccao|ccdf|ccap)-[\w-]+\.js$/)?.[1] ?? [])
      .sort();
  }

  await page.goto(baseURL);
  await expect(page.locator('[data-cert="ccaf"]')).toBeVisible();
  expect(await requestedBanks()).toEqual([]);
  await page.goto(baseURL + 'ccaf/exam/');
  await expect(page.locator('#btn-start')).toBeVisible();
  expect(await requestedBanks()).toEqual(['ccaf']);
  expect((await requestedPaths()).filter((path) => path.endsWith('.bin'))).toEqual([]);
  await page.locator('#btn-start').click();
  await expect(page.locator('#main-slot .qcard')).toBeVisible();
  const examPacks = (await requestedPaths()).filter((path) => path.endsWith('.bin'));
  expect(examPacks).toHaveLength(2);
  expect(examPacks.some((path) => path.includes('/ccaf-core-'))).toBe(true);
  expect(examPacks.some((path) => path.includes('/ccaf-questions-vi-'))).toBe(true);
  // Reject every subsequent pack request at the server, including worker fetches.
  // This is independent of browser-specific offline emulation.
  await page.context().addCookies([{ name: 'e2e-missing-pack', value: 'ccaf', url: baseURL! }]);
  await page.locator('#btn-next').click();
  await expect(page.locator('#main-slot .qcard .qnum')).toHaveText('Câu 2');
  await page.locator('#btn-prev').click();
  await expect(page.locator('#main-slot .qcard .qnum')).toHaveText('Câu 1');
  expect((await requestedPaths()).filter((path) => path.endsWith('.bin'))).toEqual(examPacks);
  await page.context().clearCookies({ name: 'e2e-missing-pack' });
  await page.locator('#btn-home').click();
  await page.locator('[data-cert="ccao"]').click();
  await expect(page.locator('#main-slot .qcard')).toBeVisible();
  expect(await requestedBanks()).toEqual(['ccaf', 'ccao']);
  await page.locator('#btn-home').click();
  await page.locator('[data-cert="ccap"]').click();
  await expect(page.locator('#main-slot .qcard')).toBeVisible();
  expect(await requestedBanks()).toEqual(['ccaf', 'ccao', 'ccap']);
  expect((await requestedPaths()).filter((path) => path.endsWith('.json'))).toEqual([]);
});

test('a missing bank manifest can recover by reloading the current build', async ({
  page,
  baseURL,
}) => {
  await page.context().addCookies([
    { name: 'e2e-bank-test', value: randomUUID(), url: baseURL! },
    { name: 'e2e-missing-bank', value: 'ccdf', url: baseURL! },
  ]);
  await page.goto(baseURL + 'ccdf/learn/');
  await expect(page.locator('#retry-bank')).toBeVisible();
  await page.context().clearCookies({ name: 'e2e-missing-bank' });
  await page.locator('#retry-bank').click();
  await expect(page.locator('#main-slot .qcard')).toBeVisible();
});

test('all static routes support direct navigation, refresh and browser history', async ({
  page,
  baseURL,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const viewport = page.viewportSize()!;
  for (const { id: cert, accent } of CERTS) {
    for (const mode of ['learn', 'exam']) {
      const url = baseURL + cert + '/' + mode + '/';
      const ready = page.locator(mode === 'learn' ? '#main-slot .qcard' : '#btn-start');
      expect((await page.goto(url))?.status()).toBe(200);
      await expect(ready).toBeVisible();
      const app = page.locator('#app[data-cert-theme="' + cert + '"]');
      const workspace = await mixedThemeColor(page, accent, 6);
      await expect(app).toHaveCSS('background-color', workspace);
      await page.setViewportSize({ width: 393, height: 852 });
      await expect(app).toHaveCSS('background-color', workspace);
      if (mode === 'learn') {
        const header = await mixedThemeColor(page, accent, 14);
        await expect(app.locator('.topbar-in')).toHaveCSS('background-color', header);
        await expect(ready).toHaveCSS('background-color', 'rgb(255, 255, 255)');
      }
      await page.setViewportSize(viewport);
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
  await expect(page.locator('#btn-start')).toBeInViewport();
  await page.locator('#btn-start').click();
  const card = page.locator('#main-slot .qcard');
  await expect(card).toHaveAttribute('data-reading-status', 'ready');
  const first = card.locator('[data-opt]').first();
  await expect(first).toBeEnabled();
  await first.click();
  await expect(first).toHaveAttribute('aria-pressed', 'true');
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
  await expect(dialog).toHaveAttribute('data-slot', 'drawer-popup');
  await expect(dialog.locator('[data-slot="drawer-swipe-handle"]')).toBeVisible();
  await expect(dialog.locator('[data-go="0"]')).toHaveAttribute('data-flagged', 'true');
  await expect(dialog.getByRole('button', { name: /^Chưa xong/ })).toBeEnabled();
  await expect(dialog.getByRole('button', { name: /^Đánh dấu \(/ })).toBeDisabled();
  await dialog.locator('[data-go="1"]').click();
  await expect(dialog).not.toBeVisible();
  await expect(page.locator('#btn-flag')).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#btn-prev').click();
  await expect(page.locator('#btn-flag')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#btn-submit')).toBeInViewport();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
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
  const trigger = page.getByRole('button', { name: 'Lọc câu hỏi' });
  const popup = page.getByRole('dialog', { name: 'Lọc câu hỏi' });
  const nodes = navigator.locator('[data-go]');
  const questions = readAuditQuestions('ccaf');
  const { stored } = productionPractice(page);
  const selectedTopics = ['d1', 'd2'];

  async function expectFilterClosed() {
    // Focus and aria-expanded can update before Base UI unmounts the closing popup.
    await expect(page.locator('#learn-filter-dialog')).toHaveCount(0);
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).toBeFocused();
    await expect(page.locator('body')).not.toHaveCSS('overflow-y', 'hidden');
  }

  async function expectNavigatorCount(count: number, mobile: boolean) {
    if (mobile) await page.locator('#learn-map-open').click();
    await expect(nodes).toHaveCount(count);
    if (mobile) {
      await page.keyboard.press('Escape');
      await expect(page.locator('#map-slot')).toBeHidden();
      await expect(page.locator('[data-slot="drawer-popup"]')).toHaveCount(0);
      await expect(page.locator('#learn-map-open')).toBeFocused();
      await expect(page.locator('body')).not.toHaveCSS('overflow-y', 'hidden');
    }
  }

  for (const viewport of [
    { width: 1366, height: 768 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    const mobile = viewport.width < 1024;
    const initialOrder = (await stored()).order;
    await expectNavigatorCount(initialOrder.length, mobile);
    await trigger.click();
    await expect(popup).toBeVisible();
    await expect(page.locator('body')).toHaveCSS('overflow-y', 'hidden');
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
    assert.deepEqual((await stored()).order, initialOrder);
    await popup.getByRole('button', { name: 'Áp dụng' }).click();
    const expectedIds = questions
      .filter((question) => selectedTopics.includes(question.topic) && question.id !== first.id)
      .map((question) => question.id);

    await expect.poll(async () => (await stored()).order).toEqual(expectedIds);
    const filtered = await stored();

    assert.deepEqual(filtered.domains, selectedTopics);
    assert.deepEqual(filtered.memoryFilters, ['new', 'weak']);
    assert.deepEqual(filtered.order, expectedIds);
    assert.deepEqual(filtered.ans, snapshot.ans);
    assert.deepEqual(filtered.checked, snapshot.checked);
    await expectFilterClosed();
    await expectNavigatorCount(expectedIds.length, mobile);
    await trigger.click();
    await expect(popup.getByRole('button', { name: /^D1 ·/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await popup.getByRole('button', { name: 'Xóa bộ lọc' }).click();
    await page.keyboard.press('Escape');
    await expectFilterClosed();
    await expectNavigatorCount(expectedIds.length, mobile);
    await trigger.click();
    await popup.getByRole('button', { name: 'Xóa bộ lọc' }).click();
    await popup.getByRole('button', { name: 'Áp dụng' }).click();
    await expectFilterClosed();
    await expectNavigatorCount(questions.length, mobile);
  }
});

test('protected practice reads questions through a dedicated worker without revealing answers', async ({
  page,
  baseURL,
}) => {
  const workers: string[] = [];
  await page.addInitScript(() => {
    const messages: unknown[] = [];
    const requests: unknown[] = [];
    Object.defineProperty(window, '__questionWorkerMessages', { value: messages });
    Object.defineProperty(window, '__questionWorkerRequests', { value: requests });
    const original = Worker.prototype.postMessage;
    const observed = new WeakSet<Worker>();
    Worker.prototype.postMessage = function (...args: Parameters<Worker['postMessage']>) {
      if (!observed.has(this)) {
        observed.add(this);
        this.addEventListener('message', (event) => {
          const value = event.data.value;
          messages.push(
            value?.pixels instanceof Uint8ClampedArray
              ? { value: { pixels: true, width: value.width, height: value.height } }
              : event.data,
          );
        });
      }
      requests.push(args[0]);
      Reflect.apply(original, this, args);
    };
  });
  page.on('worker', (worker) => workers.push(worker.url()));
  await page.goto(baseURL + 'ccaf/learn/');
  await expect(page.locator('#main-slot .qcard')).toBeVisible();
  expect(workers.some((url) => url.includes('question-bank.worker'))).toBe(true);
  await expect(page.locator('[data-surface-section="stem"]')).toHaveAttribute(
    'data-surface-status',
    'ready',
  );
  const requests = await page.evaluate(() => Reflect.get(window, '__questionWorkerRequests'));
  expect(requests.length).toBeGreaterThanOrEqual(2);
  expect(
    requests.every(
      (request: unknown[]) => Array.isArray(request) && typeof request[0] === 'number',
    ),
  ).toBe(true);
  const messages = await page.evaluate(() => Reflect.get(window, '__questionWorkerMessages'));
  const inventory = messages.find((message: { value?: unknown }) => Array.isArray(message.value));
  expect(inventory.value.length).toBeGreaterThan(1);
  expect(
    inventory.value.every(
      (item: Record<string, unknown>) => !('q' in item) && !('a' in item) && !('e' in item),
    ),
  ).toBe(true);
  const question = messages.find(
    (message: { value?: { kind?: string } }) => message.value?.kind === 'protected',
  );
  expect(question.value.a).toBeUndefined();
  expect(question.value.q).toBeUndefined();
  expect(question.value.e).toBeUndefined();
  expect(question.value.tip).toBeUndefined();
  expect(question.value.o.every((choice: Record<string, unknown>) => !('h' in choice))).toBe(true);
  expect(messages.some((message: { value?: { pixels?: boolean } }) => message.value?.pixels)).toBe(
    true,
  );
  const stem = page.locator('[data-surface-section="stem"]');
  await expect(stem).toHaveText('');
  const initial = await stem
    .locator('canvas')
    .evaluate((element: HTMLCanvasElement) => element.width);
  await page.setViewportSize({ width: 375, height: 812 });
  await expect
    .poll(() => stem.locator('canvas').evaluate((element: HTMLCanvasElement) => element.width))
    .not.toBe(initial);
  await expect(stem).toHaveAttribute('data-surface-status', 'ready');
  await expect(stem).toHaveText('');
});

test('Full HD learning workspace uses its width without sacrificing reading or navigation', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(baseURL + 'ccaf/learn/');
  const question = page.locator('#main-slot .qcard');
  const navigator = page.locator('.side');
  await expect(question.locator('.qtext')).toBeVisible();
  await expect(navigator).toHaveCSS('width', '200px');
  const laptop = await question.boundingBox();

  await page.setViewportSize({ width: 1920, height: 1080 });
  await expect(page.locator('#learn-filter')).toBeVisible();
  await expect(page.locator('#settings-toggle')).toBeVisible();
  await expect(question.locator('.qtext')).toHaveCSS('font-size', '16px');
  await expect(question.locator('[data-opt]').first()).toHaveCSS('font-size', '16px');
  await expect(navigator).toHaveCSS('width', '320px');
  await expect(question).toHaveCSS('width', '1440px');
  await expect
    .poll(() =>
      navigator
        .locator('.map')
        .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length),
    )
    .toBe(7);
  const [wide, map, header] = await Promise.all([
    question.boundingBox(),
    navigator.boundingBox(),
    page.locator('.topbar').boundingBox(),
  ]);

  assert.ok(laptop && wide && wide.width > laptop.width && wide.width >= 1400);
  assert.ok(map && map.width >= 320 && map.x + map.width < wide.x);
  assert.ok(header && header.height <= 72);
  await expect(question).toHaveCSS('overflow-y', 'visible');
  await question.locator('[data-opt]').last().scrollIntoViewIfNeeded();
  await expect(question.locator('[data-opt]').last()).toBeInViewport();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await page.locator('#learn-filter').click();
  await expect(page.getByRole('dialog', { name: 'Lọc câu hỏi' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#learn-filter')).toBeFocused();
});

test('Full HD exam setup and run use wider aligned columns', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(baseURL + 'ccaf/exam/');
  const domainPicker = page.locator('#exam-setup-domains');
  await expect(domainPicker).toBeVisible();
  const [domains, count] = await Promise.all([
    domainPicker.boundingBox(),
    page.locator('#question-count').boundingBox(),
  ]);

  assert.ok(domains && count && domains.x + domains.width < count.x);
  await page.locator('[data-exam-size="10"]').click();
  await page.locator('#btn-start').click();
  const question = page.locator('#main-slot .qcard');
  const overview = page.locator('#exam-desktop-overview');
  await expect(question).toBeVisible();
  await expect(overview).toBeVisible();
  await expect(question.locator('.qtext')).toHaveCSS('font-size', '16px');
  await expect(question.locator('[data-opt]').first()).toHaveCSS('font-size', '16px');
  const [left, center, right] = await Promise.all([
    page.locator('.side').boundingBox(),
    question.boundingBox(),
    overview.boundingBox(),
  ]);

  assert.ok(left && center && right);
  assert.ok(left.width >= 320 && center.width >= 1100 && right.width >= 280);
  assert.ok(left.x + left.width < center.x && center.x + center.width < right.x);
  assert.ok(left.y + left.height <= 1080 && right.y + right.height <= 1080);
  await expect(question).toHaveCSS('overflow-y', 'visible');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
});

test('shadcn settings and Select restore focus and preserve nested modal scroll lock', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(baseURL + 'ccaf/learn/');
  const trigger = page.locator('#settings-toggle');
  await trigger.click();
  const dialog = page.locator('#header-actions');
  const language = dialog.locator('#ui-language-select');

  await expect(dialog).toBeVisible();
  await expect(trigger).toHaveAttribute('aria-controls', 'header-actions');
  await expect(page.locator('body')).toHaveCSS('overflow-y', 'hidden');
  await language.focus();
  await language.press('ArrowDown');
  const options = page.getByRole('listbox', { name: 'Ngôn ngữ giao diện' });

  await expect(options).toBeVisible();
  await expect(options).toHaveAttribute('data-slot', 'select-content');
  await page.keyboard.press('Escape');
  await expect(options).toBeHidden();
  await expect(language).toBeFocused();
  await expect(dialog).toBeVisible();
  await expect(page.locator('body')).toHaveCSS('overflow-y', 'hidden');
  await language.press('ArrowDown');
  await expect(options).toBeVisible();
  const vietnamese = options.getByRole('option', { name: 'Tiếng Việt', exact: true });
  const english = options.getByRole('option', { name: 'English', exact: true });

  // Popup visibility does not guarantee Base UI has finished moving keyboard focus.
  await expect(vietnamese).toBeFocused();
  await vietnamese.press('ArrowUp');
  await expect(english).toBeFocused();
  await english.press('Enter');
  await expect(language).toContainText('English');
  await expect(dialog.locator('#question-language-select')).toHaveCount(0);
  await expect(dialog.locator('#explanation-language-select')).toHaveCount(0);
  await expect(page.locator('#question-language-select')).toContainText('Tiếng Việt');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(dialog).toBeVisible();
  await expect(page.locator('body')).toHaveCSS('overflow-y', 'hidden');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(page.locator('body')).not.toHaveCSS('overflow-y', 'hidden');
  await expect(page.locator('dialog')).toHaveCount(0);
});

test('a missing language pack can retry without leaving learning', async ({ page, baseURL }) => {
  await page.context().addCookies([
    { name: 'e2e-bank-test', value: randomUUID(), url: baseURL! },
    { name: 'e2e-missing-pack', value: 'ccdf-questions-vi', url: baseURL! },
  ]);
  await page.goto(baseURL + 'ccdf/learn/');
  await expect(page.locator('#retry-question')).toBeVisible();
  await page.context().clearCookies({ name: 'e2e-missing-pack' });
  await page.locator('#retry-question').click();
  await expect(page.locator('#main-slot .qcard .qtext')).toBeVisible();
});

// Base UI positions its popup asynchronously. Wait for real option focus rather
// than clicking during popup placement or relying on browser-specific scrolling.
async function chooseEnglish(page: Page, trigger: Locator, label: string, count = 2) {
  await expect(trigger).toContainText('Tiếng Việt');
  await trigger.focus();
  await trigger.press('ArrowDown');
  const options = page.getByRole('listbox', { name: label });
  const vietnamese = options.getByRole('option', { name: 'Tiếng Việt', exact: true });
  const english = options.getByRole('option', { name: 'English', exact: true });

  await expect(options).toHaveCount(1);
  const extra =
    process.env.QUESTION_BANK_SOURCE === 'synthetic' && label === 'Ngôn ngữ đề thi'
      ? count === 3
        ? 2
        : 1
      : 0;
  await expect(options.getByRole('option')).toHaveCount(count + extra);
  await expect(vietnamese).toBeFocused();
  await vietnamese.press('ArrowUp');
  await expect(english).toBeFocused();
  await english.press('Enter');
  await expect(options).toBeHidden();
  await expect(trigger).toContainText('English');
}

// Pin a translated record rather than depending on the first available question or editorial wording.
function bilingualProfessionalQuestion() {
  const question = readAuditQuestions('ccap').find((q) => q.e && q.v.e);
  assert.ok(question?.e && question.v.e);
  const en = resolveChoiceReferences(question.e.trim(), question.o);
  const vi = resolveChoiceReferences(question.v.e.trim(), question.o);
  assert.ok(en && vi && en !== vi);

  return question;
}

async function seedBilingualProfessionalRound(page: Page) {
  const question = bilingualProfessionalQuestion();
  await page.addInitScript((id) => {
    localStorage.setItem(
      'ccprac.v1.ccap.learn',
      JSON.stringify({
        order: [id],
        idx: 0,
        ans: {},
        checked: {},
        topic: '',
        memoryFilter: 'all',
        shuffle: false,
        optionOrders: null,
      }),
    );
  }, question.id);
}

async function selectLanguage(page: Page, trigger: Locator, name: string) {
  await trigger.focus();
  await trigger.press('ArrowDown');
  const list = page.getByRole('listbox');
  const options = list.getByRole('option');
  const selected = list.getByRole('option', { selected: true });
  const option = list.getByRole('option', { name, exact: true });
  await expect(selected).toBeFocused();
  const labels = await options.allTextContents();
  const index = labels.findIndex((label) => label.trim() === name);
  const selectedLabel = (await selected.innerText()).trim();
  const current = labels.findIndex((label) => label.trim() === selectedLabel);
  expect(index).toBeGreaterThanOrEqual(0);
  expect(current).toBeGreaterThanOrEqual(0);
  for (let i = current; i !== index;) {
    const next = i + Math.sign(index - i);
    await options.nth(i).press(next > i ? 'ArrowDown' : 'ArrowUp');
    await expect(options.nth(next)).toBeFocused();
    i = next;
  }
  await expect(option).toBeFocused();
  await option.press('Enter');
  await expect(list).toBeHidden();
  await expect(trigger).toContainText(name);
}

function stemPixels(stem: Locator, language: 'en' | 'vi') {
  return surfacePixels(
    stem.locator(`[data-surface-section="stem"][data-surface-language="${language}"]`),
  );
}

function explanationPixels(explanation: Locator, language: 'en' | 'vi') {
  return surfacePixels(
    explanation.locator(
      `[data-surface-section="explanation"][data-surface-language="${language}"]`,
    ),
  );
}

test('question and interface languages change independently', async ({ page, baseURL }) => {
  await page.context().addCookies([{ name: 'e2e-bank-test', value: randomUUID(), url: baseURL! }]);
  await page.addInitScript(() => {
    // A previously saved bilingual preference migrates to Vietnamese.
    if (!localStorage.getItem('ccprac.v1.lang'))
      localStorage.setItem('ccprac.v1.lang', JSON.stringify('both'));
  });

  async function requestedPacks() {
    const response = await page.request.get(baseURL + '__e2e_bank_requests');
    expect(response.ok()).toBe(true);
    const paths = (await response.json()) as string[];

    return paths
      .flatMap(
        (path) =>
          path.match(
            /\/ccap-(core|questions-en|questions-vi|explanations-en|explanations-vi)-[0-9a-f]+\.bin$/,
          )?.[1] ?? [],
      )
      .sort();
  }

  await seedBilingualProfessionalRound(page);
  await page.goto(baseURL + 'ccap/learn/');
  const stem = page.locator('#main-slot .qtext');
  await expect(stem).toBeVisible();
  const vietnamese = await stemPixels(stem, 'vi');
  const canvas = await stem.locator('canvas').elementHandle();
  const questionCard = await page.locator('#main-slot .qcard').elementHandle();

  expect(await requestedPacks()).toEqual(['core', 'questions-vi']);
  await expect(page.locator('#btn-peek')).toHaveCount(0);
  const language = page.locator('#main-slot .qcard .qhead #question-language-select');
  await chooseEnglish(page, language, 'Ngôn ngữ đề thi', 3);
  await expect.poll(() => stemPixels(stem, 'en')).not.toBe(vietnamese);
  expect(await canvas?.evaluate((element) => element.isConnected)).toBe(true);
  expect(await questionCard?.evaluate((element) => element.isConnected)).toBe(true);
  await expect(stem).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  await expect(page.locator('#btn-check')).toContainText('Kiểm tra đáp án');
  await expect(stem.locator('[data-surface-section="stem"]')).toHaveCount(1);
  expect(await requestedPacks()).toEqual(['core', 'questions-en', 'questions-vi']);
  const english = await stemPixels(stem, 'en');
  await selectLanguage(page, language, 'English + Tiếng Việt');
  await expect.poll(() => stemPixels(stem, 'en')).toBe(english);
  await surfacePixels(stem.locator('.question-translation[lang="vi"]'));
  await expect(stem.locator('.question-translation')).toHaveCSS('font-style', 'italic');
  await expect(stem.locator('.question-translation')).toHaveCSS(
    'font-size',
    (page.viewportSize()?.width ?? 0) >= 1800 ? '16px' : '14px',
  );
  const bilingualChoices = page.locator('#main-slot [data-opt]');
  await surfacePixels(bilingualChoices.first().locator('.choice-translation[lang="vi"]'));
  await expect(bilingualChoices.first().locator('.choice-translation')).toHaveCSS(
    'font-style',
    'italic',
  );
  const selectedChoice = bilingualChoices.first();
  const selectedKey = await selectedChoice.getAttribute('data-opt');
  await selectedChoice.click();
  await expect(selectedChoice).toHaveAttribute('aria-pressed', 'true');
  await selectLanguage(page, language, 'Tiếng Việt');
  await expect(stem.locator('[data-surface-section="stem"]')).toHaveCount(1);
  await expect.poll(() => stemPixels(stem, 'vi')).toBe(vietnamese);
  await expect(selectedChoice).toHaveAttribute('data-opt', selectedKey!);
  await expect(selectedChoice).toHaveAttribute('aria-pressed', 'true');
  await selectLanguage(page, language, 'English');
  await expect.poll(() => stemPixels(stem, 'en')).toBe(english);
  expect(await page.evaluate(() => localStorage.getItem('ccprac.v1.lang'))).toBe('"en"');
  const choices = page.locator('#main-slot [data-opt]');
  const check = page.locator('#btn-check');
  await expect(selectedChoice).toHaveAttribute('aria-pressed', 'true');
  for (let i = 0; i < (await choices.count()); i++) {
    if (await check.isEnabled()) break;
    const choice = choices.nth(i);
    if ((await choice.getAttribute('aria-pressed')) !== 'true') await choice.click();
  }
  await check.click();
  const explanation = page.locator('#main-slot .why');
  const vietnameseExplanation = await explanationPixels(explanation, 'vi');
  expect(await requestedPacks()).toEqual([
    'core',
    'explanations-vi',
    'questions-en',
    'questions-vi',
  ]);
  await page.locator('#settings-toggle').click();
  const ui = page.locator('#ui-language-select');
  await chooseEnglish(page, ui, 'Ngôn ngữ giao diện');
  await page.keyboard.press('Escape');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect.poll(() => explanationPixels(explanation, 'en')).not.toBe(vietnameseExplanation);
  await expect(stem.locator('[data-surface-section="stem"]')).toHaveCount(1);
  await expect.poll(() => stemPixels(stem, 'en')).toBe(english);
  expect(await requestedPacks()).toEqual([
    'core',
    'explanations-en',
    'explanations-vi',
    'questions-en',
    'questions-vi',
  ]);
  await page.reload();
  await expect(language).toContainText('English');
  await expect(stem).toBeVisible();
  await expect(stem.locator('.question-translation')).toHaveCount(0);
});

test('exam preparation pins question locale independently of interface changes', async ({
  page,
  baseURL,
}) => {
  await page.goto(baseURL + 'ccaf/exam/');
  const language = page.locator('#exam-language-select');
  await chooseEnglish(page, language, 'Ngôn ngữ đề thi');
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  await page.locator('#btn-start').click();
  await expect(page.locator('#main-slot .qcard')).toBeVisible();

  const sessionLanguage = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('ccprac.v1.ccaf.exam')!).language);

  expect(await sessionLanguage()).toBe('en');
  await page.evaluate(() => {
    localStorage.setItem('ccprac.v1.lang', JSON.stringify('vi'));
    localStorage.setItem('ccprac.v1.uiLang', JSON.stringify('en'));
    window.dispatchEvent(new Event('ccprac:storage-change'));
  });
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.locator('#btn-next').click();
  await expect(page.locator('#main-slot .qnum')).toHaveText('Question 2');
  expect(await sessionLanguage()).toBe('en');
  await page.reload();
  await expect(page.locator('#main-slot .qnum')).toHaveText('Question 2');
  expect(await sessionLanguage()).toBe('en');
});

test('explicit Vietnamese explanation with English UI and question loads only three packs', async ({
  page,
  baseURL,
}) => {
  await page.context().addCookies([{ name: 'e2e-bank-test', value: randomUUID(), url: baseURL! }]);
  await page.addInitScript(() => {
    localStorage.setItem('ccprac.v1.lang', JSON.stringify('en'));
    localStorage.setItem('ccprac.v1.uiLang', JSON.stringify('en'));
    localStorage.setItem('ccprac.v1.explanationLang', JSON.stringify('vi'));
  });
  await seedBilingualProfessionalRound(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (...args: Parameters<Worker['postMessage']>) {
      const request = args[0];
      if (Array.isArray(request) && request[4] === true && request[7] === 'presentation') {
        Reflect.set(window, '__releaseReveal', () => {
          Worker.prototype.postMessage = post;
          Reflect.apply(post, this, args);
        });

        return;
      }
      Reflect.apply(post, this, args);
    };
  });
  await page.goto(baseURL + 'ccap/learn/');
  const stem = page.locator('#main-slot .qtext');
  await expect(stem).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.locator('#settings-toggle').click();
  await expect(page.locator('#header-actions #explanation-language-select')).toHaveCount(0);
  await page.keyboard.press('Escape');
  const english = await stemPixels(stem, 'en');
  const choices = page.locator('#main-slot [data-opt]');
  const check = page.locator('#btn-check');
  for (let i = 0; i < (await choices.count()); i++) {
    await choices.nth(i).click();
    if (await check.isEnabled()) break;
  }
  const surfaces = page.locator('#main-slot .qcard canvas');
  const surfaceHosts = page.locator('#main-slot .qcard [data-surface-status]');
  await expect(surfaceHosts.first()).toHaveAttribute('data-surface-status', 'ready');
  await expect(page.locator('#main-slot .qcard [data-surface-status="loading"]')).toHaveCount(0);
  const count = await surfaces.count();
  await surfaces.evaluateAll((nodes) => {
    nodes.forEach((node) => node.setAttribute('data-reveal-continuity', 'original'));
  });
  await check.click();
  await expect
    .poll(() => page.evaluate(() => typeof Reflect.get(window, '__releaseReveal')))
    .toBe('function');
  await expect(check).toBeDisabled();
  await expect(page.locator('#main-slot .qcard .qtext')).toBeVisible();
  await expect(surfaces).toHaveCount(count);
  await expect(page.locator('canvas[data-reveal-continuity="original"]')).toHaveCount(count);
  await expect(page.locator('#main-slot .qcard [data-surface-status="ready"]')).toHaveCount(count);
  await expect.poll(() => stemPixels(stem, 'en')).toBe(english);
  await expect(page.locator('#main-slot .why')).toHaveCount(0);
  await page.evaluate(() => {
    const release = Reflect.get(window, '__releaseReveal');
    Reflect.set(window, '__releaseReveal', undefined);
    release();
  });
  const explanation = page.locator('#main-slot .why');
  await explanationPixels(explanation, 'vi');
  await expect(page.locator('canvas[data-reveal-continuity="original"]')).toHaveCount(count);
  await expect.poll(() => stemPixels(stem, 'en')).toBe(english);
  const response = await page.request.get(baseURL + '__e2e_bank_requests');
  expect(response.ok()).toBe(true);
  const paths = (await response.json()) as string[];
  const packs = paths
    .flatMap(
      (path) =>
        path.match(
          /\/ccap-(core|questions-en|questions-vi|explanations-en|explanations-vi)-[0-9a-f]+\.bin$/,
        )?.[1] ?? [],
    )
    .sort();
  expect(packs).toEqual(['core', 'explanations-vi', 'questions-en']);

  await page.setViewportSize({ width: 1920, height: 1080 });
  await expect(stem).toHaveCSS('font-size', '16px');
  await expect(choices.first()).toHaveCSS('font-size', '16px');
  await expect(explanation).toHaveCSS('font-size', '16px');
  const resizedStem = await stemPixels(stem, 'en');
  const vietnameseExplanation = await explanationPixels(explanation, 'vi');
  const toggle = page.locator('#explanation-language-select');
  await expect(toggle).toContainText('Tiếng Việt');
  await selectLanguage(page, toggle, 'English');
  await expect.poll(() => explanationPixels(explanation, 'en')).not.toBe(vietnameseExplanation);
  await expect(toggle).toContainText('English');
  await selectLanguage(page, toggle, 'Tiếng Việt');
  await expect.poll(() => explanationPixels(explanation, 'vi')).toBe(vietnameseExplanation);
  await expect.poll(() => stemPixels(stem, 'en')).toBe(resizedStem);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('revealed explanations switch quickly between Vietnamese and English', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await page.context().addCookies([
    { name: 'e2e-bank-test', value: randomUUID(), url: baseURL! },
    { name: 'e2e-slow-pack', value: 'ccap-explanations-en', url: baseURL! },
  ]);
  await page.addInitScript(() => {
    localStorage.setItem('ccprac.v1.lang', JSON.stringify('en'));
    localStorage.setItem('ccprac.v1.uiLang', JSON.stringify('vi'));
  });
  await seedBilingualProfessionalRound(page);
  await page.goto(baseURL + 'ccap/learn/');
  const stem = page.locator('#main-slot .qtext');
  await expect(stem).toBeVisible();
  const original = await stemPixels(stem, 'en');
  const choices = page.locator('#main-slot [data-opt]');
  const check = page.locator('#btn-check');
  for (let i = 0; i < (await choices.count()); i++) {
    await choices.nth(i).click();
    if (await check.isEnabled()) break;
  }
  const toggle = page.locator('#explanation-language-select');
  await expect(toggle).toHaveCount(0);
  await check.click();
  const explanation = page.locator('#main-slot .why');
  const vietnamese = await explanationPixels(explanation, 'vi');
  await expect(toggle).toContainText('Theo giao diện');
  await toggle.evaluate((element) => {
    window.scrollBy({ top: element.getBoundingClientRect().top - 180, behavior: 'instant' });
  });

  const geometry = () =>
    toggle.evaluate((element) => ({
      top: element.getBoundingClientRect().top,
      scrollY: window.scrollY,
      height: document.scrollingElement!.scrollHeight,
    }));

  const before = await geometry();
  await selectLanguage(page, toggle, 'English');
  await expect(explanation.getByRole('status')).toHaveText('Đang tải giải thích…');
  await expect(explanation.locator('[data-surface-section="explanation"]')).toHaveCount(0);
  const loading = await geometry();
  expect(Math.abs(loading.top - before.top)).toBeLessThanOrEqual(2);
  expect(Math.abs(loading.scrollY - before.scrollY)).toBeLessThanOrEqual(2);
  expect(loading.height).toBeGreaterThanOrEqual(before.height - 2);
  await expect.poll(() => explanationPixels(explanation, 'en')).not.toBe(vietnamese);
  await expect(toggle).toBeInViewport();
  expect(Math.abs((await geometry()).top - before.top)).toBeLessThanOrEqual(2);
  await expect.poll(() => stemPixels(stem, 'en')).toBe(original);
  await expect(toggle).toContainText('English');
  await selectLanguage(page, toggle, 'Tiếng Việt');
  await expect.poll(() => explanationPixels(explanation, 'vi')).toBe(vietnamese);
  await expect.poll(() => stemPixels(stem, 'en')).toBe(original);
  const response = await page.request.get(baseURL + '__e2e_bank_requests');
  expect(response.ok()).toBe(true);
  const paths = (await response.json()) as string[];
  const packs = paths
    .flatMap(
      (path) =>
        path.match(
          /\/ccap-(core|questions-en|questions-vi|explanations-en|explanations-vi)-[0-9a-f]+\.bin$/,
        )?.[1] ?? [],
    )
    .sort();
  expect(packs).toEqual(['core', 'explanations-en', 'explanations-vi', 'questions-en']);
});

test('exam review explanation language change does not scroll to question header', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await page.context().addCookies([
    { name: 'e2e-bank-test', value: randomUUID(), url: baseURL! },
    { name: 'e2e-slow-pack', value: 'ccap-explanations-en', url: baseURL! },
  ]);
  const first = bilingualProfessionalQuestion();
  const ids = [
    first.id,
    ...readAuditQuestions('ccap')
      .filter((q) => q.id !== first.id)
      .slice(0, 9)
      .map((q) => q.id),
  ];
  await page.addInitScript((ids) => {
    localStorage.setItem(
      'ccprac.v1.ccap.exam',
      JSON.stringify({
        phase: 'run',
        language: 'vi',
        ids,
        idx: 0,
        ans: {},
        size: '10',
        start: Date.now(),
        optionOrders: null,
      }),
    );
  }, ids);
  await page.goto(baseURL + 'ccap/exam/');
  await expect(page.locator('#main-slot .qcard')).toBeVisible();
  await page.locator('#main-slot [data-opt]').first().click();
  await page.locator('#btn-submit').click();
  await page.locator('#modal-root [data-x="1"]').click();
  await page.locator('#btn-review-all').click();
  const review = page.locator('#exam-review');
  const explanation = review.locator('.why');
  const toggle = review.locator('#explanation-language-select');
  await expect(toggle).toContainText('Theo giao diện');
  await explanationPixels(explanation, 'vi');
  // Separate initial selection anchoring from the subsequent language change.
  await expect(review.locator('[data-reading-frame]')).toHaveAttribute(
    'data-reading-status',
    'ready',
  );
  await expect(page.locator('html')).not.toHaveAttribute('data-reading-transition', '');
  await expect(review.locator('.qnum')).toBeInViewport({ ratio: 1 });
  await toggle.evaluate((element) => {
    window.scrollBy({ top: element.getBoundingClientRect().top - 180, behavior: 'instant' });
  });

  const geometry = () =>
    toggle.evaluate((element) => ({
      top: element.getBoundingClientRect().top,
      scrollY: window.scrollY,
      height: document.scrollingElement!.scrollHeight,
    }));

  const before = await geometry();
  const number = await review.locator('.qnum').innerText();
  await selectLanguage(page, toggle, 'English');
  await expect(explanation.getByRole('status')).toHaveText('Đang tải giải thích…');
  const loading = await geometry();
  expect(Math.abs(loading.top - before.top)).toBeLessThanOrEqual(2);
  expect(Math.abs(loading.scrollY - before.scrollY)).toBeLessThanOrEqual(2);
  expect(loading.height).toBeGreaterThanOrEqual(before.height - 2);
  await explanationPixels(explanation, 'en');
  await expect(explanation.getByRole('status')).toHaveCount(0);
  await expect(toggle).toBeInViewport();
  expect(Math.abs((await geometry()).top - before.top)).toBeLessThanOrEqual(2);
  await expect(review.locator('.qnum')).toHaveText(number);
  await selectLanguage(page, review.locator('#question-language-select'), 'English + Tiếng Việt');
  const stem = review.locator('.qtext');
  await stemPixels(stem, 'en');
  await stemPixels(stem, 'vi');
  await expect(stem.locator('.question-translation')).toHaveCSS('font-style', 'italic');
  await surfacePixels(review.locator('[data-opt]').first().locator('.choice-translation'));
});

test('synthetic Japanese study, bilingual rendering and independent explanation locale', async ({
  page,
  baseURL,
}) => {
  test.skip(process.env.QUESTION_BANK_SOURCE !== 'synthetic');
  const question = readRecords('ccaf')[0];
  await page.context().addCookies([{ name: 'e2e-bank-test', value: randomUUID(), url: baseURL! }]);
  await page.addInitScript((id) => {
    localStorage.setItem('ccprac.v1.lang', JSON.stringify('ja'));
    localStorage.setItem('ccprac.v1.uiLang', JSON.stringify('en'));
    localStorage.setItem('ccprac.v1.explanationLang', JSON.stringify('ja'));
    if (!localStorage.getItem('ccprac.v1.ccaf.learn'))
      localStorage.setItem(
        'ccprac.v1.ccaf.learn',
        JSON.stringify({
          order: [id],
          idx: 0,
          ans: {},
          checked: {},
          shuffle: false,
          optionOrders: null,
        }),
      );
  }, question.id);
  await page.goto(baseURL + 'ccaf/learn/');
  const card = page.locator('#main-slot .qcard');
  const stem = card.locator('.qtext');
  const trigger = card.locator('#question-language-select');
  await expect(trigger).toContainText('日本語');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await surfacePixels(stem.locator('[data-surface-section="stem"][data-surface-language="ja"]'));
  const response = await page.request.get(baseURL + '__e2e_bank_requests');
  const initial = (await response.json()) as string[];
  expect(initial.some((path) => path.includes('ccaf-questions-ja-'))).toBe(true);
  expect(initial.some((path) => path.includes('ccaf-questions-en-'))).toBe(false);
  for (const key of question.correctChoiceIds)
    await card.locator('[data-opt="' + key + '"]').click();
  await page.locator('#btn-check').click();
  await expect(card.locator('.feedback')).toHaveClass(/\bok\b/);
  await surfacePixels(
    card.locator('[data-surface-section="explanation"][data-surface-language="ja"]'),
  );
  await selectLanguage(page, trigger, 'English + 日本語');
  await surfacePixels(stem.locator('[data-surface-section="stem"][data-surface-language="en"]'));
  await surfacePixels(stem.locator('.question-translation[lang="ja"]'));
  await expect(card.locator('.choice-translation[lang="ja"]').first()).toBeVisible();
  await page.setViewportSize({ width: 375, height: 812 });
  await surfacePixels(stem.locator('.question-translation[lang="ja"]'));
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await selectLanguage(page, card.locator('#explanation-language-select'), 'English');
  await surfacePixels(
    card.locator('[data-surface-section="explanation"][data-surface-language="en"]'),
  );
});
