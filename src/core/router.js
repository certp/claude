import { certById } from '../catalog/certificates.js';

function parseHash(){
  const m = location.hash.match(/^#\/(\w+)(?:\/(learn|exam))?/);
  if (m && certById(m[1])) return {cert:m[1], mode:m[2]||'learn'};
  return {cert:null, mode:null};
}
let routeHandler;
function go(hash) {
  if (location.hash === hash) routeHandler?.();
  else location.hash = hash;
}
function startRouter(handler) {
  routeHandler = handler;
  window.addEventListener('hashchange', handler);
  return handler();
}

export { parseHash, go, startRouter };
