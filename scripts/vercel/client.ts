export type Deployment = {
  uid: string;
  url: string;
  projectId?: string;
  target?: string | null;
  meta?: { previewPr?: string };
};

export function eligible(deployment: Deployment, pr: string, keep = '') {
  return (
    deployment.target !== 'production' &&
    deployment.meta?.previewPr === pr &&
    deployment.url !== keep
  );
}

export function createClient(token: string, projectId: string, orgId: string) {
  async function request(path: string, method = 'GET') {
    const url = new URL(path, 'https://api.vercel.com');
    if (orgId.startsWith('team_')) url.searchParams.set('teamId', orgId);
    const response = await fetch(url, {
      method,
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(30_000),
    });
    if (response.status === 404 && method === 'DELETE') return null;
    if (!response.ok) throw new Error(`Vercel API: ${method} ${response.status}`);

    return response.json();
  }

  async function list() {
    const project = await request(`/v9/projects/${projectId}`);
    if (project.id !== projectId || project.link != null) {
      throw new Error('Expected dedicated Vercel project');
    }
    const deployments: Deployment[] = [];
    const cursors = new Set<number>();
    let cursor: number | undefined;
    do {
      const query = new URLSearchParams({ projectId, limit: '100' });
      if (cursor) query.set('until', String(cursor));
      const page = await request(`/v6/deployments?${query}`);
      if (!Array.isArray(page.deployments)) throw new Error('Invalid deployment list');
      deployments.push(...page.deployments);
      cursor = page.pagination?.next ?? undefined;
      if (cursor) {
        if (cursors.has(cursor)) throw new Error('Repeated pagination cursor');
        cursors.add(cursor);
      }
    } while (cursor);

    return deployments;
  }

  return { request, list };
}
