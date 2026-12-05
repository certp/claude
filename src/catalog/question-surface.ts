import type { CertId, DisplayLanguage, QuestionMetadata } from './types';

export type QuestionPresentation = QuestionMetadata & {
  kind: 'protected';
  contentFormat?: 'markdown';
  cert: CertId;
  language: DisplayLanguage;
  translationLocale?: DisplayLanguage;
  explanationLanguage?: DisplayLanguage;
  qualityFlags?: string[];
  a?: string[];
  hasExplanation: boolean;
  missingExplanation?: boolean;
  tipInfo?: { caution: boolean; contrast: boolean; cues: boolean };
};

export type SurfaceSection = 'stem' | 'choice' | 'explanation' | 'tip' | 'contrast' | 'cues';

export type SurfaceRequest = {
  section: SurfaceSection;
  choiceKey?: string;
  order: string[];
  width: number;
  dpr: number;
  fontSize: number;
  lineHeight: number;
  fontWeight: string;
  fontStyle?: 'normal' | 'italic';
  fontFamily: string;
  color: string;
  selectable?: boolean;
};

export type TextRange = { start: number; end: number };

export type GlyphBox = TextRange & {
  x: number;
  y: number;
  width: number;
  height: number;
  word: TextRange;
  paragraph: TextRange;
};

export type SurfaceFrame = {
  pixels: Uint8ClampedArray<ArrayBuffer>;
  pixelWidth: number;
  pixelHeight: number;
  width: number;
  height: number;
  geometry?: GlyphBox[];
  textHeight?: number;
};

export type CopyRequest =
  | { copy: 'question' | 'explanation'; order: string[] }
  | (Pick<SurfaceRequest, 'section' | 'choiceKey' | 'order'> & TextRange & { copy: 'selection' });

export function isSolutionSection(section: SurfaceSection) {
  return section !== 'stem' && section !== 'choice';
}

export type PresentationRequest = 'presentation' | SurfaceRequest | CopyRequest;

export function isCopyRequest(value: unknown): value is CopyRequest {
  if (!value || typeof value !== 'object') return false;
  const request = value as Partial<
    Pick<SurfaceRequest, 'section' | 'choiceKey' | 'order'> & TextRange
  > & {
    copy?: CopyRequest['copy'];
  };

  return (
    Array.isArray(request.order) &&
    request.order.every((key) => typeof key === 'string') &&
    (request.copy === 'question' ||
      request.copy === 'explanation' ||
      (request.copy === 'selection' &&
        isSectionRequest(request) &&
        Number.isSafeInteger(request.start) &&
        Number.isSafeInteger(request.end) &&
        typeof request.start === 'number' &&
        typeof request.end === 'number' &&
        request.start >= 0 &&
        request.end > request.start))
  );
}

export function isSurfaceFrame(value: unknown): value is SurfaceFrame {
  return (
    !!value &&
    typeof value === 'object' &&
    'pixels' in value &&
    value.pixels instanceof Uint8ClampedArray
  );
}

function isSectionRequest(request: { section?: SurfaceSection; choiceKey?: string }) {
  return (
    ['stem', 'choice', 'explanation', 'tip', 'contrast', 'cues'].includes(request.section ?? '') &&
    (request.section === 'choice'
      ? typeof request.choiceKey === 'string'
      : request.choiceKey === undefined)
  );
}

export function isSurfaceRequest(value: unknown): value is SurfaceRequest {
  if (!value || typeof value !== 'object') return false;
  const request = value as Partial<SurfaceRequest>;

  return (
    isSectionRequest(request) &&
    (request.selectable === undefined || typeof request.selectable === 'boolean') &&
    Array.isArray(request.order) &&
    request.order.every((key) => typeof key === 'string') &&
    ['width', 'dpr', 'fontSize', 'lineHeight'].every((key) =>
      Number.isFinite(request[key as 'width' | 'dpr' | 'fontSize' | 'lineHeight']),
    ) &&
    typeof request.fontWeight === 'string' &&
    (request.fontStyle === undefined ||
      request.fontStyle === 'normal' ||
      request.fontStyle === 'italic') &&
    typeof request.fontFamily === 'string' &&
    typeof request.color === 'string'
  );
}

export function releaseSurfaceFrame(frame: SurfaceFrame) {
  frame.pixels.fill(0);
}
