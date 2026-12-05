import { DOMParser } from '@xmldom/xmldom';

import type { SvgDiagram } from '../../src/catalog/types.ts';

const namespace = 'http://www.w3.org/2000/svg';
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
const attributes = new Set(
  'xmlns viewBox width height x y x1 y1 x2 y2 cx cy r rx ry d points transform fill fill-opacity fill-rule stroke stroke-width stroke-opacity stroke-dasharray stroke-linejoin stroke-linecap opacity font-family font-size font-weight font-style text-decoration text-anchor dominant-baseline dy dx id class marker-start marker-mid marker-end markerWidth markerHeight markerUnits orient refX refY preserveAspectRatio'.split(
    ' ',
  ),
);

export function validateStaticSvg(diagram: SvgDiagram): SvgDiagram {
  const { svg, width, height } = diagram;
  if (
    typeof svg !== 'string' ||
    svg.length > 262_144 ||
    /<!DOCTYPE|<!ENTITY|<\?/i.test(svg) ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0 ||
    width > 2048 ||
    height > 2048
  )
    throw new Error('Invalid SVG diagram bounds');
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  const root = doc.documentElement;
  if (
    !root ||
    root.localName !== 'svg' ||
    root.namespaceURI !== namespace ||
    Number(root.getAttribute('width')) !== width ||
    Number(root.getAttribute('height')) !== height ||
    root.getAttribute('viewBox') !== '0 0 ' + width + ' ' + height
  )
    throw new Error('Invalid SVG diagram root');
  const nodes = [root, ...Array.from(root.getElementsByTagName('*'))];
  if (nodes.length > 4096) throw new Error('SVG element budget exceeded');
  for (const node of nodes) {
    if (node.namespaceURI !== namespace || !elements.has(node.localName))
      throw new Error('Unexpected SVG element');
    for (const attribute of Array.from(node.attributes)) {
      const { name, value } = attribute;
      if (
        (!attributes.has(name) && !/^data-[\w-]+$/.test(name)) ||
        /var\(|color-mix\(|@import/i.test(value) ||
        /url\((?!#[\w-]+\))/i.test(value) ||
        (name === 'xmlns' && value !== namespace)
      )
        throw new Error('Unexpected SVG attribute');
    }
    for (const child of Array.from(node.childNodes))
      if (![1, 3, 8].includes(child.nodeType)) throw new Error('Unexpected SVG node');
  }

  return diagram;
}
