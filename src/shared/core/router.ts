import { certById } from '#/catalog/certificates.ts';
import type { CertId, PracticeMode } from '#/catalog/types.ts';

// Parse legacy bookmarks; TanStack Router owns navigation and browser history.
function parseHash(hash = ''): { cert: CertId; mode: PracticeMode } | { cert: null; mode: null } {
  const m = hash.match(/^#?\/(\w+)(?:\/(learn|exam))?\/?$/);
  const cert = m && certById(m[1]);
  if (cert) return { cert: cert.id, mode: m[2] === 'exam' ? 'exam' : 'learn' };
  return { cert: null, mode: null };
}

export { parseHash };
