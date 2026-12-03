import { expect, test, type Locator } from '@playwright/test';

async function ready(surface: Locator) {
  await expect(surface).toHaveAttribute('data-surface-status', 'ready');
  await expect(surface).toHaveText('');
  const bitmap = surface.locator('canvas');
  await expect(bitmap).toBeVisible();
  let reason = 'not-ready';
  try {
    await expect
      .poll(async () => {
        reason = await surface.evaluate((host) => {
          const canvas = host.querySelector('canvas');
          if (!canvas || host.getAttribute('data-surface-status') !== 'ready') return 'not-ready';
          const width = Math.floor(host.getBoundingClientRect().width);
          if (Number(canvas.dataset.renderWidth) !== Math.min(width, 4096)) return 'stale-width';
          const context = canvas.getContext('2d');
          if (!context || !canvas.width || !canvas.height) return 'missing-context';
          const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
          for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) return 'ready';

          return 'blank-pixels';
        });

        return reason;
      })
      .toBe('ready');
  } catch (error) {
    console.log('SURFACE diagnostic ' + reason);
    throw error;
  }
}

async function readyCard(card: Locator) {
  await expect(card).toHaveAttribute('data-reading-status', 'ready');
  await expect(card.page().locator('html')).not.toHaveAttribute('data-reading-transition');
  await expect
    .poll(() =>
      card.evaluate((host) => {
        if (
          host.getAttribute('data-reading-status') !== 'ready' ||
          document.documentElement.hasAttribute('data-reading-transition')
        )
          return false;
        const surfaces = Array.from(host.querySelectorAll('[data-surface-section]'));

        return (
          surfaces.length > 0 &&
          surfaces.every((surface) => {
            const canvas = surface.querySelector('canvas');
            if (
              surface.getAttribute('data-surface-status') !== 'ready' ||
              surface.textContent ||
              !canvas ||
              getComputedStyle(canvas).visibility !== 'visible' ||
              Number(canvas.dataset.renderWidth) !==
                Math.min(Math.floor(surface.getBoundingClientRect().width), 4096)
            )
              return false;
            const context = canvas.getContext('2d');
            if (!context || !canvas.width || !canvas.height) return false;
            const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
            for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) return true;

            return false;
          })
        );
      }),
    )
    .toBe(true);
}

for (const cert of ['ccaf', 'ccao', 'ccdf', 'ccap']) {
  test(
    cert + ' production surfaces show pixels and survive responsive layout',
    async ({ page, baseURL }) => {
      await page.goto(baseURL + cert + '/learn/');
      const card = page.locator('#main-slot .qcard');
      await readyCard(card);
      const stem = card.locator('[data-surface-section="stem"]');
      const choice = card.locator('[data-opt]').first();
      await expect(choice.locator('[data-surface-section="choice"]')).toHaveText('');
      const desktop = await stem
        .locator('canvas')
        .evaluate((canvas: HTMLCanvasElement) => canvas.width);
      await page.setViewportSize({ width: 320, height: 740 });
      await expect
        .poll(() => stem.locator('canvas').evaluate((canvas: HTMLCanvasElement) => canvas.width))
        .toBeLessThan(desktop);
      await readyCard(card);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await choice.click();
      await expect(choice).toHaveAttribute('aria-pressed', 'true');
      await readyCard(card);
      await page.setViewportSize({ width: 1366, height: 768 });
      await readyCard(card);
      const check = page.locator('#btn-check');
      for (const option of (await card.locator('[data-opt]').all()).slice(1)) {
        if (await check.isEnabled()) break;
        await option.click();
      }
      await check.click();
      await page.locator('#btn-next').click();
      await expect(card.locator('.qnum')).toHaveText(/2$/);
      await readyCard(card);
      await page.locator('#btn-prev').click();
      await expect(card.locator('.qnum')).toHaveText(/1$/);
      await readyCard(card);
      await page.reload();
      await readyCard(card);
      await expect(page.locator('#main-slot [data-opt]').first()).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    },
  );
}

test('learn reveal and exam review render protected solutions and preserve controls', async ({
  page,
  baseURL,
}) => {
  await page.goto(baseURL + 'ccap/learn/');
  const card = page.locator('#main-slot .qcard');
  await readyCard(card);
  const check = page.locator('#btn-check');
  for (const choice of await card.locator('[data-opt]').all()) {
    await choice.click();
    if (await check.isEnabled()) break;
  }
  await check.click();
  await expect(card.locator('.feedback')).toBeVisible();
  await readyCard(card);
  await ready(card.locator('[data-surface-section="explanation"]'));
  await expect(card.locator('[data-opt]').first()).toBeDisabled();

  await page.goto(baseURL + 'ccaf/exam/');
  await page.locator('[data-exam-size="10"]').click();
  await page.locator('#btn-start').click();
  await readyCard(card);
  await expect(card.locator('[data-surface-section="explanation"]')).toHaveCount(0);
  await card.locator('[data-opt]').first().click();
  await page.locator('#btn-submit').click();
  await page.locator('#modal-root [data-x="1"]').click();
  await expect(page.locator('#btn-retake')).toBeVisible();
  await page.locator('#btn-review-all').click();
  const review = page.locator('#exam-review .qcard');
  await readyCard(review);
  await expect(review.locator('[data-opt]').first()).toBeDisabled();
  const revision = await review.getAttribute('data-reading-revision');
  await page.locator('#btn-review-next').click();
  await expect(review).not.toHaveAttribute('data-reading-revision', revision!);
  await readyCard(review);
});

test('resize and navigation churn settles on the current rendered question', async ({
  page,
  baseURL,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.name));
  await page.goto(baseURL + 'ccaf/learn/');
  const card = page.locator('#main-slot .qcard');
  await readyCard(card);
  const frame = await card.elementHandle();
  const footer = await page.locator('.qfoot').elementHandle();
  const previousCanvas = await card.locator('[data-surface-section="stem"] canvas').elementHandle();
  const check = page.locator('#btn-check');
  for (const option of await card.locator('[data-opt]').all()) {
    await option.click();
    if (await check.isEnabled()) break;
  }
  await check.click();
  await page.locator('#btn-next').click();
  await expect(card.locator('.qnum')).toHaveText(/2$/);
  expect(await frame?.evaluate((element) => element.isConnected)).toBe(true);
  expect(await footer?.evaluate((element) => element.isConnected)).toBe(true);
  expect(await previousCanvas?.evaluate((element) => element.isConnected)).toBe(false);
  for (const width of [320, 1024, 375, 1440, 390, 1366])
    await page.setViewportSize({ width, height: 844 });
  await page.locator('#btn-prev').click();
  await expect(card.locator('.qnum')).toHaveText(/1$/);
  await readyCard(card);
  expect(errors.length).toBe(0);
});

test('reading transitions avoid square placeholders and release only completed frames', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(baseURL + 'ccap/learn/');
  const card = page.locator('#main-slot .qcard');
  await readyCard(card);
  const nativeTransition = await page.evaluate(() => {
    const root = document.documentElement;
    root.dataset.e2eReadingCommits = '0';
    root.dataset.e2eReadingIncomplete = '0';
    root.dataset.e2eLoadingHeight = '0';

    function inspectPlaceholders() {
      for (const canvas of document.querySelectorAll<HTMLCanvasElement>(
        '[data-surface-status="loading"] canvas',
      )) {
        if (canvas.width !== 1 || canvas.height !== 1) continue;
        const height = Math.ceil(canvas.getBoundingClientRect().height);
        root.dataset.e2eLoadingHeight = String(
          Math.max(Number(root.dataset.e2eLoadingHeight), height),
        );
      }
    }

    new MutationObserver(inspectPlaceholders).observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-surface-status'],
    });
    const start = document.startViewTransition?.bind(document);
    if (!start) return false;
    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      value(update: () => Promise<void>) {
        return start(async () => {
          await update();
          const incomplete = document.querySelector(
            '[data-reading-frame] [data-reading-content][aria-busy="true"], [data-reading-frame] [data-surface-status="loading"]',
          );
          root.dataset.e2eReadingCommits = String(Number(root.dataset.e2eReadingCommits) + 1);
          if (incomplete) root.dataset.e2eReadingIncomplete = '1';
        });
      },
    });

    return true;
  });
  await page.locator('.side [data-go="1"]').click();
  await expect(card.locator('.qnum')).toHaveText(/2$/);
  await readyCard(card);
  if (nativeTransition)
    await expect(page.locator('html')).toHaveAttribute('data-e2e-reading-commits', '1');
  await page.locator('#question-language-select').click();
  await page.getByRole('option', { name: 'English', exact: true }).click();
  await expect(card.locator('[data-surface-section="stem"]')).toHaveAttribute(
    'data-surface-language',
    'en',
  );
  await readyCard(card);
  if (nativeTransition) {
    await expect(page.locator('html')).toHaveAttribute('data-e2e-reading-commits', '2');
    await expect(page.locator('html')).toHaveAttribute('data-e2e-reading-incomplete', '0');
  }
  await expect(page.locator('html')).toHaveAttribute('data-e2e-loading-height', '0');
});

test('cold reading frames cannot accept an answer until all pixels are ready', async ({
  page,
  baseURL,
}) => {
  test.skip(process.env.QUESTION_BANK_SOURCE !== 'synthetic');
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    const held: (() => void)[] = [];
    let holding = true;
    window.addEventListener(
      'release-test-frames',
      () => {
        holding = false;
        for (const release of held.splice(0)) release();
      },
      { once: true },
    );
    window.Worker = class extends NativeWorker {
      constructor(...args: ConstructorParameters<typeof Worker>) {
        super(...args);
        this.addEventListener('message', (event) => {
          if (!holding || !(event.data?.value?.pixels instanceof Uint8ClampedArray)) return;
          event.stopImmediatePropagation();
          held.push(() => this.dispatchEvent(new MessageEvent('message', { data: event.data })));
          document.documentElement.dataset.heldFrames = String(held.length);
        });
      }
    };
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(baseURL + 'ccaf/exam/');
  await page.locator('#btn-start').click();
  const card = page.locator('#main-slot .qcard');
  const first = card.locator('[data-opt]').first();
  await expect(page.locator('html')).toHaveAttribute('data-held-frames', /^[1-9]\d*$/);
  await expect(card).toHaveAttribute('data-reading-status', 'loading');
  await expect(first).toBeDisabled();
  await expect(page.locator('#btn-clear-answer')).toBeDisabled();
  await page.evaluate(() => window.dispatchEvent(new Event('release-test-frames')));
  await readyCard(card);
  await expect(first).toBeEnabled();
  await first.click();
  await expect(first).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#btn-clear-answer')).toBeEnabled();
});
