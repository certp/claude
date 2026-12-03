import { PREVIEW_BANK, SYNTHETIC_COUNT } from './bank-profile.ts';
import type { CertId } from './types';

export const REAL_QUESTION_COUNTS = Object.freeze({ ccaf: 283, ccao: 193, ccdf: 155, ccap: 113 });

export const QUESTION_COUNTS = Object.freeze({
  ...REAL_QUESTION_COUNTS,
  ...(PREVIEW_BANK ? { synthetic: SYNTHETIC_COUNT } : {}),
}) as Readonly<Record<CertId, number>>;
