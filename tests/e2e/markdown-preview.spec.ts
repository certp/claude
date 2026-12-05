import { expect, test, type Locator } from '@playwright/test';

async function ready(surface: Locator) {
  await expect(surface).toHaveAttribute('data-surface-status', 'ready');
  await expect(surface).toHaveText('');
  await expect(surface.locator('canvas')).toBeVisible();
  await expect(surface.locator('svg, img')).toHaveCount(0);
}

async function diagramPainted(surface: Locator) {
  return surface.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    const context = canvas.getContext('2d');
    if (!context) return false;
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    // The diagram has a white raster background and colored marks; the prose
    // surface uses transparent pixels with the existing text color.
    let white = 0;
    let ink = 0;
    for (let i = Math.floor(canvas.height / 2) * canvas.width * 4; i < pixels.length; i += 4) {
      if (pixels[i + 3] < 240) continue;
      if (pixels[i] > 245 && pixels[i + 1] > 245 && pixels[i + 2] > 245) white++;
      if (pixels[i] < 180 && pixels[i + 1] < 180 && pixels[i + 2] < 180) ink++;
    }

    return white > 100 && ink > 20;
  });
}

test('encrypted synthetic Markdown question supports preview, copy, selection and locale changes', async ({
  page,
  baseURL,
}, testInfo) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.addInitScript(() => {
    localStorage.setItem('ccprac.v1.lang', JSON.stringify('en'));
    localStorage.setItem('ccprac.v1.explanationLang', JSON.stringify('en'));
    localStorage.setItem(
      'ccprac.v1.ccao.learn',
      JSON.stringify({
        order: ['synthetic-ccao-0193', 'synthetic-ccao-0192'],
        idx: 0,
        ans: {},
        checked: {},
        topic: '',
        memoryFilter: 'all',
        shuffle: false,
        optionOrders: null,
      }),
    );

    function recordCopy(text: string) {
      const question =
        text.includes('Synthetic Markdown preview:') &&
        text.includes('Inspect the label and accept the tile only if it is valid.');
      const explanation = text.includes(
        'The diagram shows how a valid label leads to acceptance and an invalid label stops the operation.',
      );
      document.documentElement.dataset.markdownCopy = explanation
        ? 'diagram-description'
        : question
          ? 'question'
          : 'unexpected';
    }

    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        write: async (items: ClipboardItem[]) => {
          const text = await (await items[0].getType('text/plain')).text();
          recordCopy(text);
        },
        writeText: async (text: string) => {
          recordCopy(text);
        },
      },
    });
  });
  await page.goto(baseURL + 'ccao/learn/');
  const card = page.locator('#main-slot .qcard');
  const stem = card.locator('[data-surface-section="stem"]');
  await ready(stem);
  await expect(card.locator('[data-content-format="markdown"]')).toBeVisible();
  await expect(card).not.toContainText('Synthetic Markdown preview:');
  await expect(stem).toHaveAttribute('data-surface-language', 'en');
  await expect(card.locator('[data-opt]')).toHaveCount(3);
  await expect(card.locator('[data-surface-section="explanation"]')).toHaveCount(0);
  const overlay = stem.locator('[data-selection-overlay]');
  await overlay.dblclick({ position: { x: 10, y: 10 } });
  await expect(overlay.locator('[data-selection-active]').first()).toBeVisible();
  await expect(card.locator('[data-selection-handle]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  const copyQuestion = card.locator('[data-copy-section="question"]');
  await copyQuestion.click();
  await expect(copyQuestion).toHaveAttribute('data-copy-status', 'copied');
  await expect(page.locator('html')).toHaveAttribute('data-markdown-copy', 'question');
  await card.locator('[data-opt="B"]').click();
  await page.locator('#btn-check').click();
  const explanation = card.locator('[data-surface-section="explanation"]');
  await ready(explanation);
  await expect(explanation).toHaveAttribute('data-surface-language', 'en');
  await expect.poll(() => diagramPainted(explanation)).toBe(true);
  const explanationOverlay = explanation.locator('[data-selection-overlay]');
  await expect
    .poll(async () => {
      const canvas = await explanation.locator('canvas').boundingBox();
      const text = await explanationOverlay.boundingBox();

      return !!canvas && !!text && canvas.height > text.height;
    })
    .toBe(true);
  const copyExplanation = card.locator('[data-copy-section="explanation"]');
  await copyExplanation.click();
  await expect(copyExplanation).toHaveAttribute('data-copy-status', 'copied');
  await expect(page.locator('html')).toHaveAttribute('data-markdown-copy', 'diagram-description');
  await expect(card).not.toContainText('The diagram shows how a valid label');
  expect(
    await page.evaluate(() =>
      [
        document.documentElement.outerHTML,
        JSON.stringify(localStorage),
        JSON.stringify(sessionStorage),
      ].every(
        (value) =>
          !value.includes('Synthetic Markdown preview:') &&
          !value.includes('The diagram shows how a valid label') &&
          !value.includes('iVBORw0KGgo') &&
          !value.includes('Read tile label') &&
          !value.includes('Accept tile'),
      ),
    ),
  ).toBe(true);
  await testInfo.attach('markdown-desktop', {
    body: await explanation.screenshot({ path: testInfo.outputPath('markdown-desktop.png') }),
    contentType: 'image/png',
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      explanation.evaluate((host) => {
        const canvas = host.querySelector('canvas');

        return (
          Number(canvas?.dataset.renderWidth) === Math.floor(host.getBoundingClientRect().width)
        );
      }),
    )
    .toBe(true);
  await ready(explanation);
  await expect.poll(() => diagramPainted(explanation)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await testInfo.attach('markdown-mobile', {
    body: await explanation.screenshot({ path: testInfo.outputPath('markdown-mobile.png') }),
    contentType: 'image/png',
  });
  await card.locator('#explanation-language-select').click();
  await page.getByRole('option', { name: 'Tiếng Việt', exact: true }).click();
  await expect(explanation).toHaveAttribute('data-surface-language', 'vi');
  await ready(explanation);
  await expect.poll(() => diagramPainted(explanation)).toBe(true);
  await card.locator('#explanation-language-select').click();
  await page.getByRole('option', { name: '日本語', exact: true }).click();
  await expect(explanation).toHaveAttribute('data-surface-language', 'ja');
  await ready(explanation);
  await expect.poll(() => diagramPainted(explanation)).toBe(true);
  await page.locator('#btn-next').click();
  await ready(stem);
  await expect(card.locator('[data-content-format="markdown"]')).toHaveCount(0);
  await expect(card.locator('[data-surface-section="explanation"]')).toHaveCount(0);
});
