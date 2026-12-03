import type { GlyphBox, TextRange } from './question-surface';

export function nearestGlyph(boxes: GlyphBox[], x: number, y: number): GlyphBox | undefined {
  let nearest: GlyphBox | undefined;
  let distance = Infinity;
  for (const box of boxes) {
    const dy = Math.abs(y - box.y - box.height / 2);
    const dx = Math.max(box.x - x, 0, x - box.x - box.width);
    const score = dy * 10000 + dx;
    if (score < distance) {
      nearest = box;
      distance = score;
    }
  }

  return nearest;
}

export function selectionBoundary(box: GlyphBox, x: number) {
  return x < box.x + box.width / 2 ? box.start : box.end;
}

export function orderedRange(anchor: number, focus: number): TextRange {
  return { start: Math.min(anchor, focus), end: Math.max(anchor, focus) };
}

export function overlaps(a: TextRange, b: TextRange) {
  return a.start < b.end && b.start < a.end;
}

export function rangeBoxes(boxes: GlyphBox[], range: TextRange) {
  const result: { x: number; y: number; width: number; height: number }[] = [];
  for (const box of boxes) {
    if (!overlaps(box, range)) continue;
    const last = result.at(-1);
    if (last?.y === box.y) last.width = Math.max(last.width, box.x + box.width - last.x);
    else result.push({ x: box.x, y: box.y, width: box.width, height: box.height });
  }

  return result;
}
