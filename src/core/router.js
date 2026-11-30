import { certById } from '../catalog/certificates.js';

// Parse legacy bookmarks; TanStack Router owns navigation and browser history.
function parseHash(hash = '') {
  const m = hash.match(/^#?\/(\w+)(?:\/(learn|exam))?\/?$/);
  if (m && certById(m[1])) return { cert: m[1], mode: m[2] || 'learn' };
  return { cert: null, mode: null };
}

export { parseHash };
