import { releaseSurfaceFrame, type SurfaceRequest } from '../../src/catalog/question-surface';
import { renderQuestionSurface } from '../../src/catalog/question-surface.worker';
import type { QuestionView } from '../../src/catalog/types';
import { adaptiveReadback } from './adaptive-readback';
import { pixelDifference } from './pixel-difference';

const probe: QuestionView = {
  id: 'synthetic-capability',
  topic: 'd1',
  m: 1,
  q: '<p>AaBbGgWw 0123456789 <b>Bold</b> <i>Italic</i> Tiếng Việt 日本語 😀</p><pre>  x += 1;</pre>',
  o: [{ k: 'a', h: 'Synthetic' }],
};

export function createReadbackQualifier() {
  const decisions = new Map<string, boolean>();
  let probes = 0;
  let probeMs = 0;

  return {
    accepts(request: SurfaceRequest) {
      if (!adaptiveReadback(request)) return false;
      const key = JSON.stringify([
        request.color,
        request.dpr,
        request.fontFamily,
        request.fontSize,
        request.lineHeight,
        request.fontWeight,
        request.fontStyle,
      ]);
      const previous = decisions.get(key);
      if (previous !== undefined) return previous;
      if (decisions.size >= 64) return false;
      const start = performance.now();
      probes++;
      let qualified = false;
      const input: SurfaceRequest = {
        ...request,
        section: 'stem',
        order: ['a'],
        choiceKey: undefined,
        width: 241.5,
        selectable: true,
      };
      try {
        const reference = renderQuestionSurface(probe, input);
        try {
          const candidate = renderQuestionSurface(probe, input, undefined, undefined, {
            readFrequently: true,
          });
          try {
            if (
              candidate.width === reference.width &&
              candidate.height === reference.height &&
              candidate.pixelWidth === reference.pixelWidth &&
              candidate.pixelHeight === reference.pixelHeight &&
              candidate.pixels.length === reference.pixels.length &&
              JSON.stringify(candidate.geometry) === JSON.stringify(reference.geometry)
            ) {
              const diff = pixelDifference(
                reference.pixels,
                candidate.pixels,
                reference.pixelWidth,
              );
              // Keep a guard band below the matrix limits; do not fit the thresholds to its cases.
              qualified =
                diff.boundsEqual &&
                diff.inkUnion > 0 &&
                diff.missingInk === 0 &&
                diff.addedInk === 0 &&
                diff.strongInkUnion === diff.strongInkIntersection &&
                diff.maxAlphaError <= 1 &&
                diff.maxCompositeError <= 2.5 &&
                diff.compositeError / diff.inkUnion <= 0.75;
            }
          } finally {
            releaseSurfaceFrame(candidate);
          }
        } finally {
          releaseSurfaceFrame(reference);
        }
      } catch {
        qualified = false;
      }
      probeMs += performance.now() - start;
      decisions.set(key, qualified);

      return qualified;
    },
    stats() {
      return { probes, probeMs, accepted: [...decisions.values()].filter(Boolean).length };
    },
  };
}
