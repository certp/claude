import { releaseSurfaceFrame, type SurfaceRequest } from '../../src/catalog/question-surface';
import { renderQuestionSurface } from '../../src/catalog/question-surface.worker';
import { richTextRuns } from '../../src/catalog/surface-parser';
import type { QuestionView } from '../../src/catalog/types';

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

// Cover opaque and translucent colors at both integer and fractional DPR.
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

export function verifySurfaceParity(samples: string[]) {
  const profilesChecked = [...profiles, ...factorialProfiles].map(({ name, ...style }) => {
    let cacheMismatches = 0;
    for (const [index, q] of samples.entries()) {
      const view: QuestionView = {
        id: 'synthetic-surface',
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
        const frame = renderQuestionSurface(view, request);
        try {
          if (
            frame.width !== baseline.width ||
            frame.height !== baseline.height ||
            frame.pixelWidth !== baseline.pixelWidth ||
            frame.pixelHeight !== baseline.pixelHeight ||
            frame.pixels.length !== baseline.pixels.length ||
            JSON.stringify(frame.geometry) !== JSON.stringify(baseline.geometry) ||
            frame.pixels.some((value, offset) => value !== baseline.pixels[offset])
          )
            cacheMismatches++;
        } finally {
          releaseSurfaceFrame(frame);
        }
      } finally {
        releaseSurfaceFrame(baseline);
      }
    }

    return { name, cases: samples.length, cacheMismatches };
  });

  return {
    cases: profilesChecked.reduce((sum, profile) => sum + profile.cases, 0),
    cacheMismatches: profilesChecked.reduce((sum, profile) => sum + profile.cacheMismatches, 0),
    profiles: profilesChecked,
  };
}
