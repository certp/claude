import type { SurfaceRequest } from '../../src/catalog/question-surface';

// Deliberately conservative experiment. Reject unknown syntax, wide-gamut colors,
// transparency and nonintegral DPR rather than assuming they are safe.
export function adaptiveReadback(request: Pick<SurfaceRequest, 'color' | 'dpr'>) {
  const { color, dpr } = request;
  if (!Number.isInteger(dpr) || dpr < 1 || dpr > 3) return false;
  const value = color.trim();
  if (/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value)) return true;
  const rgb = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i.exec(value);

  return !!rgb && rgb.slice(1).every((channel) => Number(channel) <= 255);
}
