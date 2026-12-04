import type { Page } from '@playwright/test';

export async function nativeFirstWord(page: Page, html: string) {
  if (process.env.QUESTION_BANK_SOURCE !== 'synthetic')
    throw new Error('Native selection reference requires the synthetic bank');
  const reference = await page.context().newPage();
  try {
    await reference.goto('about:blank');
    const point = await reference.evaluate((source) => {
      const parsed = new DOMParser().parseFromString(source, 'text/html');
      const block = document.createElement('div');
      block.style.cssText = 'font: 16px/24px sans-serif; width: 600px; white-space: normal';
      block.textContent = parsed.body.textContent;
      document.body.append(block);
      const node = block.firstChild;
      if (!(node instanceof Text)) throw new Error('Empty native selection fixture');
      const start = node.data.search(/\S/u);
      if (start < 0) throw new Error('Expected selectable text');
      const range = document.createRange();
      range.setStart(node, start);
      range.setEnd(node, start + 1);
      const rect = range.getBoundingClientRect();

      return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    }, html);
    await reference.mouse.dblclick(point.x, point.y);
    const result = await reference.evaluate(() => {
      const selection = window.getSelection();

      return {
        text: selection?.toString() ?? '',
        anchor: selection?.anchorOffset ?? 0,
        focus: selection?.focusOffset ?? 0,
      };
    });
    if (!result.text || result.anchor === result.focus)
      throw new Error('Native double-click did not select a word');

    return result;
  } finally {
    await reference.close();
  }
}
