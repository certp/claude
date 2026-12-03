declare const __PREVIEW_BANK__: boolean;

export const PREVIEW_BANK =
  typeof __PREVIEW_BANK__ !== 'undefined'
    ? __PREVIEW_BANK__
    : typeof process !== 'undefined' && process.env.QUESTION_BANK_SOURCE === 'preview';

export const SYNTHETIC_CERT = 'synthetic' as const;

export const SYNTHETIC_COUNT = 120;
