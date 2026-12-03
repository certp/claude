import type { CertId, DisplayLanguage, QuestionMetadata } from './types';

export type QuestionPresentation = QuestionMetadata & {
  kind: 'protected';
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
};

export type SurfaceFrame = {
  pixels: Uint8ClampedArray<ArrayBuffer>;
  pixelWidth: number;
  pixelHeight: number;
  width: number;
  height: number;
};

export type CopyRequest = {
  copy: 'question' | 'explanation';
  order: string[];
};

export type PresentationRequest = 'presentation' | SurfaceRequest | CopyRequest;

export function isCopyRequest(value: unknown): value is CopyRequest {
  if (!value || typeof value !== 'object') return false;
  const request = value as Partial<CopyRequest>;

  return (
    (request.copy === 'question' || request.copy === 'explanation') &&
    Array.isArray(request.order) &&
    request.order.every((key) => typeof key === 'string')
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

export function isSurfaceRequest(value: unknown): value is SurfaceRequest {
  if (!value || typeof value !== 'object') return false;
  const request = value as Partial<SurfaceRequest>;

  return (
    ['stem', 'choice', 'explanation', 'tip', 'contrast', 'cues'].includes(request.section ?? '') &&
    (request.section === 'choice'
      ? typeof request.choiceKey === 'string'
      : request.choiceKey === undefined) &&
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
