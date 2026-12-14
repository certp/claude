import type { BrowserContext } from '@playwright/test';
import { renderMermaidSVG } from 'beautiful-mermaid';
import type { RootContent } from 'mdast';

import {
  diagramDimensions,
  MAX_DIAGRAM_DIMENSION,
  MAX_DIAGRAM_PIXELS,
} from '../../src/catalog/markdown-surface.ts';
import { resolveChoiceReferences } from '../../src/catalog/question-format.ts';
import type { TextRun } from '../../src/catalog/surface-parser.ts';
import { blockRuns, inlineRuns, markdownParser } from './markdown-runs.ts';

export function compileQuestion(source: string, choices: string[]) {
  return compileSections(markdownParser().parse(source).children, choices);
}

export function compileSections(nodes: RootContent[], choices: string[]) {
  const names = ['Question', ...choices, 'Explanation'];
  const sections: TextRun[][] = [];
  let diagram = '';
  for (const node of nodes) {
    if (node.type === 'heading' && node.depth === 2) {
      const label = node.children
        .flatMap((child) => inlineRuns(child))
        .map(({ text }) => text)
        .join('');
      if (label !== names[sections.length]) throw new Error('Unexpected fixture section');
      sections.push([]);
    } else if (
      node.type === 'code' &&
      node.lang === 'mermaid' &&
      sections.length === names.length &&
      !diagram
    ) {
      diagram = node.value;
    } else if (sections.length && !diagram) {
      const runs = sections[sections.length - 1];
      if (runs.length) runs.push({ text: '\n\n' });
      runs.push(...blockRuns(node));
    } else {
      throw new Error('Unexpected Markdown section content');
    }
  }
  if (sections.length !== names.length || sections.some((section) => !section.length))
    throw new Error('Incomplete synthetic fixture');
  const options = choices.map((k) => ({ k }));
  if (
    sections[sections.length - 1].some(
      ({ text }) => resolveChoiceReferences(text, options) === null,
    )
  )
    throw new Error('Invalid Markdown choice reference');

  return { sections, diagram };
}

export async function rasterizeDiagram(context: BrowserContext, diagram: string) {
  // Compile SVG in Node; the isolated browser only rasterizes the generated output.
  const svg = renderMermaidSVG(diagram, {
    bg: '#ffffff',
    fg: '#18181b',
    accent: '#4f46e5',
    muted: '#71717a',
    border: '#e1e5ed',
    font: 'Arial',
    interactive: false,
  });
  const compiler = await context.newPage();
  try {
    await compiler.route('**/*', (route) => route.abort());
    await compiler.setContent('<!doctype html><html><body><main></main></body></html>');
    await compiler.evaluate(
      ({ svg, maxDimension, maxPixels }) => {
        const main = document.querySelector('main');
        if (!main) throw new Error('Missing compiler container');
        main.innerHTML = svg;
        const image = main.querySelector('svg');
        if (!image || image.querySelector('foreignObject')) throw new Error('Unexpected diagram');
        const { width, height } = image.viewBox.baseVal;
        if (
          !(width > 0 && height > 0) ||
          width * 2 > maxDimension ||
          height * 2 > maxDimension ||
          Math.ceil(width * 2) * Math.ceil(height * 2) > maxPixels
        )
          throw new Error('Invalid diagram bounds');
        image.style.maxWidth = 'none';
        image.style.width = width * 2 + 'px';
        image.style.height = height * 2 + 'px';
      },
      { svg, maxDimension: MAX_DIAGRAM_DIMENSION, maxPixels: MAX_DIAGRAM_PIXELS },
    );
    const labels = await compiler.locator('main > svg text').allTextContents();
    const png = await compiler.locator('main > svg').screenshot({ animations: 'disabled' });
    diagramDimensions(png.toString('base64'));

    return { png, labels };
  } finally {
    await compiler.close();
  }
}
