const buildIdPattern = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/;

export async function fetchLatestBuild(url: URL, signal: AbortSignal) {
  const request = new URL(url);
  request.searchParams.set('_check', String(Date.now()));
  try {
    const response = await fetch(request, { cache: 'no-store', signal });
    if (!response.ok) return null;
    const version = (await response.text()).trim();

    return buildIdPattern.test(version) ? version : null;
  } catch {
    // Offline or an incomplete deployment must not interrupt practice.
    return null;
  }
}

export function buildReloadUrl(href: string, version: string) {
  const url = new URL(href);
  url.searchParams.set('_build', version + '-' + Date.now());

  return url.href;
}
