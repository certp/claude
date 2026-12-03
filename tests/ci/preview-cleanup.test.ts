import { describe, expect, it } from 'vite-plus/test';

import { eligible } from '../../scripts/vercel/client';

describe('preview cleanup safety', () => {
  const preview = { uid: 'dpl_test', url: 'test.vercel.app', meta: { previewPr: '98' } };

  it('selects only the requested PR', () => {
    expect(eligible(preview, '98')).toBe(true);
    expect(eligible(preview, '99')).toBe(false);
  });

  it('preserves production and the retained preview', () => {
    expect(eligible({ ...preview, target: 'production' }, '98')).toBe(false);
    expect(eligible(preview, '98', preview.url)).toBe(false);
  });
});
