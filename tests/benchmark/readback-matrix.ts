import { releaseSurfaceFrame, type SurfaceRequest } from '../../src/catalog/question-surface';
import { renderQuestionSurface } from '../../src/catalog/question-surface.worker';
import { richTextRuns } from '../../src/catalog/surface-parser';
import type { QuestionView } from '../../src/catalog/types';
import { pixelDifference } from './pixel-difference';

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

export function verifyReadbackMatrix(samples: string[]) {
  let cacheMismatches = 0;
  const results = profiles.map(({ name, ...style }) => {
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
      const baseline = renderQuestionSurface(view, request, undefined, richTextRuns, {
        cacheMetrics: false,
      });
      try {
        const reference = renderQuestionSurface(view, request);
        try {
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
            )
              result.rejected++;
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
    profiles: results,
  };
}
