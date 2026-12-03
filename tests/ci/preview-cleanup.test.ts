import { describe, expect, it, vi } from 'vite-plus/test';

import { createClient, eligible, removeEligible } from '../../scripts/vercel/client';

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

describe('cleanup API safety', () => {
  const preview = {
    uid: 'dpl_test',
    url: 'test.vercel.app',
    projectId: 'project',
    meta: { previewPr: '98' },
  };

  it('rechecks PR state before deleting', async () => {
    const request = vi.fn().mockResolvedValue(preview);
    const allowed = vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    await removeEligible({ list: async () => [preview], request }, 'project', allowed);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('skips deployments already removed by another cleanup', async () => {
    const request = vi.fn().mockResolvedValue(null);
    await removeEligible({ list: async () => [preview], request }, 'project', async () => true);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('fails closed when deployment lookup fails', async () => {
    const request = vi.fn().mockRejectedValue(new Error('API unavailable'));
    await expect(
      removeEligible({ list: async () => [preview], request }, 'project', async () => true),
    ).rejects.toThrow('API unavailable');
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('handles concurrent deletion and empty successful responses', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);
    const client = createClient('token', 'project', 'team_test');
    expect(await client.request('/v13/deployments/dpl_test')).toBeNull();
    expect(await client.request('/v13/deployments/dpl_test', 'DELETE')).toBeNull();
  });
});
