import assert from 'node:assert/strict';

import { test, expect } from '@playwright/test';

test('learning focus layout keeps settings out of the reading area', async ({ page, baseURL }) => {
  await page.goto(baseURL + 'ccaf/learn/');
  await expect(page.locator('#main-slot .qcard')).toBeVisible();
  for (const width of [1920, 1366, 1194, 1100, 1024, 1023, 834, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(page.locator('#header-actions')).toBeHidden();
    await expect(page.locator('#learn-filter')).toBeVisible();
    await page.locator('#settings-toggle').click();
    await expect(page.locator('#ui-language-select')).toBeVisible();
    await expect(page.locator('#header-actions #question-language-select')).toHaveCount(0);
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
  for (const width of [320, 390, 768, 834, 1023, 1024, 1100, 1194]) {
    await page.setViewportSize({ width, height: 844 });
    const header = await page.locator('.topbar').boundingBox();
    assert.ok(
      header && header.height <= 72,
      'Compact responsive toolbar',
    );
    await page.locator('#settings-toggle').click();
    const language = page.locator('#ui-language-select');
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
  await expect(page.locator('#question-count')).toBeVisible();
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
  const size = await page.locator('#question-count').boundingBox();
  assert.ok(domains && size && size.y + size.height <= domains.y);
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
    await expect(page.locator('body')).toHaveCSS('overflow-y', 'hidden');
    const trigger = panel.getByRole('combobox', { name: 'Ngôn ngữ' });
    await expect(trigger).toBeVisible();
    const before = await panel.boundingBox();
    await trigger.click();
    const popup = page.getByRole('listbox', { name: 'Ngôn ngữ' });
    await expect(popup).toBeVisible();
    await expect(page.locator('[data-slot="select-content"]')).toBeVisible();
    await expect(page.locator('body')).toHaveCSS('overflow-y', 'hidden');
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
    await expect(page.locator('body')).toHaveCSS('overflow-y', 'hidden');
    await expect(trigger).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(page.locator('body')).not.toHaveCSS('overflow-y', 'hidden');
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
  const domain = page.locator('[data-exam-domain]').first();
  await expect(domain).toHaveAttribute('aria-pressed', 'true');
  const checkedColor = await domain.evaluate((el) => getComputedStyle(el).backgroundColor);
  await domain.click();
  await expect(domain).toHaveAttribute('aria-pressed', 'false');
  await expect
    .poll(() => domain.evaluate((el) => getComputedStyle(el).backgroundColor))
    .not.toBe(checkedColor);
  await domain.click();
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
  for (const width of [1366, 834, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(toolbar).toBeHidden();
    if (width < 1024) await page.locator('#settings-toggle').click();
    await expect(page.locator('#btn-reveal')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Trộn lại thứ tự' })).toBeEnabled();
    await expect(page.locator('#btn-reset')).toBeVisible();
    await expect(page.locator('#btn-retry')).toHaveCount(0);
    if (width < 1024) await page.keyboard.press('Escape');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  }
});

test('phone learning controls leave room for the question and remain reachable', async ({
  page,
  baseURL,
}) => {
  for (const viewport of [
    { width: 320, height: 568 },
    { width: 375, height: 812 },
    { width: 390, height: 844 },
    { width: 393, height: 852 },
    { width: 430, height: 932 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto(baseURL + 'ccap/learn/');
    const stem = page.locator('.qtext');
    await expect(stem).toBeVisible();
    const bounds = await stem.boundingBox();
    assert.ok(bounds && bounds.y <= 220, 'Question starts near the top of the phone viewport');
    await expect(page.locator('#question-language-select')).toBeVisible();
    await expect(page.locator('#exam-deadline-trigger')).toBeVisible();
    await expect(page.locator('#memory-overview')).toBeVisible();
    await page.locator('#settings-toggle').click();
    for (const id of ['btn-reshuffle', 'btn-reveal', 'btn-reset']) {
      await expect(page.locator('#header-actions #' + id)).toBeVisible();
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('#header-actions')).toBeHidden();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  }
});

test('learning navigation uses the snap drawer on iPhone and the sidebar on desktop', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto(baseURL + 'ccap/learn/');
  await expect(page.locator('.qnum')).toHaveText('Câu 1');
  await expect(page.locator('#main-slot .stats #learn-filter')).toBeVisible();
  await expect(page.locator('.side')).toHaveCount(0);
  await page.locator('#learn-map-open').click();
  await expect(page.locator('[data-slot="drawer-popup"]')).toBeVisible();
  await page.locator('#map-slot [data-go="1"]').click();
  await expect(page.locator('[data-slot="drawer-popup"]')).toBeHidden();
  await expect(page.locator('.qnum')).toHaveText('Câu 2');
  await page.setViewportSize({ width: 1920, height: 1080 });
  await expect(page.locator('.side #learn-filter')).toBeVisible();
  await expect(page.locator('#learn-map-open')).toHaveCount(0);
  await expect(page.locator('[aria-current="step"]')).toHaveAttribute('data-go', '1');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
});
