import { readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = process.env.APP_BASE || '/';
const output = fileURLToPath(new URL('../../dist/', import.meta.url));
const types: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
};
// Worker module requests are not exposed consistently through Playwright's page routing.
const bankRequests = new Map<string, string[]>();
const server = createServer((req, res) => {
  const path = new URL(req.url ?? '/', 'http://localhost').pathname;
  if (!path.startsWith(base)) {
    res.writeHead(404).end();
    return;
  }
  // Test-only request observation and fault injection, scoped to each browser context.
  const cookie = req.headers.cookie ?? '';
  const testId = cookie.match(/(?:^|;\s*)e2e-bank-test=([\w-]+)/)?.[1];
  if (testId) {
    const observed = bankRequests.get(testId) ?? [];
    bankRequests.set(testId, observed);
    if (path === base + '__e2e_bank_requests') {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      res.end(JSON.stringify([...observed]));
      return;
    }
    const bank = path.match(/\/_?(ccaf|ccao|ccdf|ccap)-[\w-]+\.js$/)?.[1];
    if (bank || path.endsWith('.bin') || (path.includes('/data/') && path.endsWith('.json')))
      observed.push(path);
    const blocked = cookie.match(/(?:^|;\s*)e2e-missing-bank=(ccaf|ccao|ccdf|ccap)/)?.[1];
    const blockedPack = cookie.match(/(?:^|;\s*)e2e-missing-pack=([\w-]+)/)?.[1];
    if (
      (bank && bank === blocked) ||
      (blockedPack && path.endsWith('.bin') && path.includes('/' + blockedPack + '-'))
    ) {
      res.writeHead(404, { 'Cache-Control': 'no-store' }).end();
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
  }
  try {
    let file = resolve(output, decodeURIComponent(path.slice(base.length)));
    const root = resolve(output);
    if (file !== root && !file.startsWith(root + sep)) {
      res.writeHead(403).end();
      return;
    }
    if (statSync(file).isDirectory()) file = resolve(file, 'index.html');
    res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream');
    const bytes = readFileSync(file);
    const slowPack = testId && cookie.match(/(?:^|;\s*)e2e-slow-pack=([\w-]+)/)?.[1];
    if (slowPack && path.endsWith('.bin') && path.includes('/' + slowPack + '-')) {
      setTimeout(() => res.end(bytes), 1500);
    } else res.end(bytes);
  } catch {
    res.writeHead(404).end();
  }
});

server.listen(Number(process.env.PORT || 4173), '127.0.0.1');
