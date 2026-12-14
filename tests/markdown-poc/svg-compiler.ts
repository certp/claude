import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import { renderMermaidSVG } from 'beautiful-mermaid';

import { validateStaticSvg } from './svg-validation.ts';

// Scope: the pinned generator and synthetic flowchart fixtures only.
// This is not a general-purpose sanitizer for untrusted SVG uploads.
const colors: Record<string, string> = {
  '--bg': '#ffffff',
  '--fg': '#18181b',
  '--_text': '#18181b',
  '--_text-sec': '#71717a',
  '--_text-muted': '#71717a',
  '--_text-faint': '#c5c5c6',
  '--_line': '#8c8c8d',
  '--_arrow': '#4f46e5',
  '--_node-fill': '#f8f8f8',
  '--_node-stroke': '#e1e5ed',
  '--_group-fill': '#ffffff',
  '--_group-hdr': '#f3f3f4',
  '--_inner-stroke': '#e3e3e4',
  '--_key-badge': '#e8e8e8',
};
const elements = new Set([
  'svg',
  'defs',
  'marker',
  'g',
  'rect',
  'polygon',
  'polyline',
  'path',
  'line',
  'circle',
  'ellipse',
  'text',
  'tspan',
]);

export function compileStaticSvg(diagram: string) {
  const source = renderMermaidSVG(diagram, {
    bg: '#ffffff',
    fg: '#18181b',
    accent: '#4f46e5',
    muted: '#71717a',
    border: '#e1e5ed',
    font: 'Arial',
    interactive: false,
  });
  if (source.length > 262_144 || /<!DOCTYPE|<!ENTITY/i.test(source))
    throw new Error('Unexpected synthetic SVG');
  const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
  const root = doc.documentElement;
  if (!root || root.localName !== 'svg') throw new Error('Invalid diagram root');
  const width = Number(root.getAttribute('width'));
  const height = Number(root.getAttribute('height'));
  if (!(width > 0 && height > 0) || width > 2048 || height > 2048)
    throw new Error('Invalid synthetic SVG bounds');

  // Remove the generator's Google Fonts import and variable derivation rules.
  for (const style of Array.from(root.getElementsByTagName('style')))
    style.parentNode?.removeChild(style);
  root.removeAttribute('style');
  root.setAttribute('font-family', 'Arial, sans-serif');
  for (const node of [root, ...Array.from(root.getElementsByTagName('*'))]) {
    if (!elements.has(node.localName)) throw new Error('Unexpected SVG element');
    for (const attribute of Array.from(node.attributes)) {
      const name = attribute.name;
      const value = attribute.value.replace(/var\((--[\w-]+)\)/g, (_, key: string) => {
        const color = colors[key];
        if (!color) throw new Error('Unresolved diagram color');

        return color;
      });
      if (
        /^on/i.test(name) ||
        /(?:^|:)href$/i.test(name) ||
        name === 'style' ||
        /var\(|color-mix\(|@import/i.test(value) ||
        /url\((?!#[\w-]+\))/i.test(value)
      )
        throw new Error('Unexpected SVG attribute');
      if (value !== attribute.value) node.setAttribute(name, value);
    }
  }
  const background = doc.createElementNS('http://www.w3.org/2000/svg', 'rect');
  background.setAttribute('width', String(width));
  background.setAttribute('height', String(height));
  background.setAttribute('fill', '#ffffff');
  root.insertBefore(background, root.firstChild);
  const svg = new XMLSerializer().serializeToString(root);

  return validateStaticSvg({ svg, width, height });
}
