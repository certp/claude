import { releaseSurfaceFrame, type SurfaceRequest } from '../../src/catalog/question-surface';
import { renderQuestionSurface } from '../../src/catalog/question-surface.worker';
import { richTextRuns } from '../../src/catalog/surface-parser';
import type { QuestionView } from '../../src/catalog/types';
import { adaptiveReadback } from './adaptive-readback';
import { pixelDifference } from './pixel-difference';
import { createReadbackQualifier } from './readback-qualifier';

type Profile = Pick<
  SurfaceRequest,
  'width' | 'dpr' | 'fontSize' | 'lineHeight' | 'fontFamily' | 'fontWeight' | 'color' | 'fontStyle'
> & { name: string };

const profiles: Profile[] = [
  {
    name: 'mobile-light',
    width: 320,
    dpr: 3,
    fontSize: 14,
    lineHeight: 21,
    fontFamily: 'system-ui, sans-serif',
    fontWeight: '400',
    color: '#171717',
  },
  {
    name: 'mobile-dark',
    width: 390,
    dpr: 3,
    fontSize: 16,
    lineHeight: 24,
    fontFamily: 'system-ui, sans-serif',
    fontWeight: '400',
    color: '#fafafa',
  },
  {
    name: 'tablet-light',
    width: 600,
    dpr: 2,
    fontSize: 16,
    lineHeight: 24,
    fontFamily: 'Arial, sans-serif',
    fontWeight: '500',
    color: '#27272a',
  },
  {
    name: 'tablet-dark',
    width: 768,
    dpr: 2,
    fontSize: 18,
    lineHeight: 27,
    fontFamily: 'system-ui, sans-serif',
    fontWeight: '600',
    color: '#a1a1aa',
  },
  {
    name: 'desktop-serif',
    width: 960,
    dpr: 1,
    fontSize: 20,
    lineHeight: 30,
    fontFamily: 'Georgia, serif',
    fontWeight: '400',
    fontStyle: 'italic',
    color: '#4f46e5',
  },
  {
    name: 'desktop-mono',
    width: 720,
    dpr: 1,
    fontSize: 13,
    lineHeight: 20,
    fontFamily: 'monospace',
    fontWeight: '700',
    color: '#dc2626',
  },
  {
    name: 'fractional-dpr',
    width: 481,
    dpr: 1.5,
    fontSize: 15,
    lineHeight: 23,
    fontFamily: 'Arial, sans-serif',
    fontWeight: '400',
    color: 'rgba(35, 120, 180, 0.72)',
  },
  {
    name: 'fractional-width',
    width: 537.5,
    dpr: 2.5,
    fontSize: 17,
    lineHeight: 26,
    fontFamily: 'system-ui, sans-serif',
    fontWeight: '700',
    color: '#16a34a',
  },
];

// A controlled 2 × 2 experiment holds typography, RGB channels and dimensions
// constant while varying opacity and DPR independently. Use the same samples.
const factorialProfiles: Profile[] = [1.5, 2].flatMap((dpr) =>
  [false, true].map((opaque) => ({
    name: 'factorial-' + dpr + (opaque ? '-opaque' : '-translucent'),
    width: 481,
    dpr,
    fontSize: 15,
    lineHeight: 23,
    fontFamily: 'Arial, sans-serif',
    fontWeight: '400',
    color: opaque ? 'rgb(35, 120, 180)' : 'rgba(35, 120, 180, 0.72)',
  })),
);

export function verifyReadbackMatrix(samples: string[]) {
  let cacheMismatches = 0;
  const qualifier = createReadbackQualifier();
  const results = [...profiles, ...factorialProfiles].map(({ name, ...style }) => {
    const result = {
      name,
      cases: 0,
      geometryMismatches: 0,
      pixelMismatches: 0,
      boundsMismatches: 0,
      sizeMismatches: 0,
      missingInk: 0,
      addedInk: 0,
      strongInkMismatches: 0,
      maxAlphaError: 0,
      maxCompositeError: 0,
      worstMeanCompositeError: 0,
      rejected: 0,
      adaptiveFast: 0,
      adaptiveFallback: 0,
      adaptiveRejected: 0,
      qualifiedFast: 0,
      qualifiedFallback: 0,
      qualifiedRejected: 0,
      fallbackMismatches: 0,
    };
    for (const [index, q] of samples.entries()) {
      const view: QuestionView = {
        id: 'synthetic-readback',
        topic: 'd1',
        m: 1,
        q,
        o: [{ k: 'a', h: 'Sample answer' }],
      };
      const request: SurfaceRequest = {
        ...style,
        section: 'stem',
        order: ['a'],
        selectable: index % 2 === 0,
      };
      const fast = adaptiveReadback(request);
      const qualified = qualifier.accepts(request);
      if (qualified) result.qualifiedFast++;
      else result.qualifiedFallback++;
      if (fast) result.adaptiveFast++;
      else result.adaptiveFallback++;
      const baseline = renderQuestionSurface(view, request, undefined, richTextRuns, {
        cacheMetrics: false,
      });
      try {
        const reference = renderQuestionSurface(view, request);
        try {
          if (!qualified) {
            const fallback = renderQuestionSurface(view, request, undefined, richTextRuns, {
              readFrequently: false,
            });
            try {
              if (
                fallback.width !== reference.width ||
                fallback.height !== reference.height ||
                fallback.pixelWidth !== reference.pixelWidth ||
                fallback.pixelHeight !== reference.pixelHeight ||
                fallback.pixels.length !== reference.pixels.length ||
                JSON.stringify(fallback.geometry) !== JSON.stringify(reference.geometry) ||
                fallback.pixels.some((value, offset) => value !== reference.pixels[offset])
              )
                result.fallbackMismatches++;
            } finally {
              releaseSurfaceFrame(fallback);
            }
          }
          const candidate = renderQuestionSurface(view, request, undefined, richTextRuns, {
            readFrequently: true,
          });
          try {
            result.cases++;
            const referenceSize =
              reference.pixelWidth === baseline.pixelWidth &&
              reference.pixelHeight === baseline.pixelHeight &&
              reference.width === baseline.width &&
              reference.height === baseline.height &&
              reference.pixels.length === baseline.pixels.length;
            if (
              !referenceSize ||
              JSON.stringify(reference.geometry) !== JSON.stringify(baseline.geometry) ||
              reference.pixels.some((value, offset) => value !== baseline.pixels[offset])
            )
              cacheMismatches++;
            const size =
              reference.pixelWidth === candidate.pixelWidth &&
              reference.pixelHeight === candidate.pixelHeight &&
              reference.width === candidate.width &&
              reference.height === candidate.height &&
              reference.pixels.length === candidate.pixels.length;
            const geometry =
              JSON.stringify(reference.geometry) === JSON.stringify(candidate.geometry);
            if (!geometry) result.geometryMismatches++;
            if (!size) {
              result.sizeMismatches++;
              result.rejected++;
              if (fast) result.adaptiveRejected++;
              if (qualified) result.qualifiedRejected++;
              continue;
            }
            if (candidate.pixels.some((value, offset) => value !== reference.pixels[offset]))
              result.pixelMismatches++;
            const diff = pixelDifference(reference.pixels, candidate.pixels, reference.pixelWidth);
            const mean = diff.compositeError / Math.max(1, diff.inkUnion);
            const strong = diff.strongInkUnion - diff.strongInkIntersection;
            result.missingInk += diff.missingInk;
            result.addedInk += diff.addedInk;
            result.strongInkMismatches += strong;
            if (!diff.boundsEqual) result.boundsMismatches++;
            result.maxAlphaError = Math.max(result.maxAlphaError, diff.maxAlphaError);
            result.maxCompositeError = Math.max(result.maxCompositeError, diff.maxCompositeError);
            result.worstMeanCompositeError = Math.max(result.worstMeanCompositeError, mean);
            // Conservative candidate-only qualification, not a production correctness gate.
            if (
              !geometry ||
              !diff.boundsEqual ||
              !diff.inkUnion ||
              diff.missingInk ||
              diff.addedInk ||
              strong ||
              diff.maxAlphaError > 1 ||
              diff.maxCompositeError > 3 ||
              mean > 1
            ) {
              result.rejected++;
              if (fast) result.adaptiveRejected++;
              if (qualified) result.qualifiedRejected++;
            }
          } finally {
            releaseSurfaceFrame(candidate);
          }
        } finally {
          releaseSurfaceFrame(reference);
        }
      } finally {
        releaseSurfaceFrame(baseline);
      }
    }

    return result;
  });

  return {
    cases: results.reduce((sum, result) => sum + result.cases, 0),
    rejected: results.reduce((sum, result) => sum + result.rejected, 0),
    cacheMismatches,
    adaptiveFast: results.reduce((sum, result) => sum + result.adaptiveFast, 0),
    adaptiveFallback: results.reduce((sum, result) => sum + result.adaptiveFallback, 0),
    adaptiveRejected: results.reduce((sum, result) => sum + result.adaptiveRejected, 0),
    qualifiedFast: results.reduce((sum, result) => sum + result.qualifiedFast, 0),
    qualifiedFallback: results.reduce((sum, result) => sum + result.qualifiedFallback, 0),
    qualifiedRejected: results.reduce((sum, result) => sum + result.qualifiedRejected, 0),
    fallbackMismatches: results.reduce((sum, result) => sum + result.fallbackMismatches, 0),
    qualification: qualifier.stats(),
    profiles: results,
  };
}
