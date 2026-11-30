import { readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { transpileModule, ModuleKind, ScriptTarget } from 'typescript';

const base = process.env.APP_BASE || '/';
const output = fileURLToPath(new URL('../../dist/client/', import.meta.url));
const types: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};
const server = createServer((req, res) => {
  const path = new URL(req.url ?? '/', 'http://localhost').pathname;
  // Keep the browser codec fixture separate from the production bundle.
  if (path === '/codec-fixture/') {
    res.setHeader('Content-Type', 'text/html');
    res.end('<!doctype html><title>Memory codec test</title>');
    return;
  }
  if (/^\/src\/memory\/(ledger|history)\.ts$/.test(path)) {
    res.setHeader('Content-Type', 'application/javascript');
    const source = readFileSync(new URL('../..' + path, import.meta.url), 'utf8');
    res.end(
      transpileModule(source, {
        compilerOptions: { module: ModuleKind.ESNext, target: ScriptTarget.ES2022 },
      }).outputText,
    );
    return;
  }
  if (!path.startsWith(base)) {
    res.writeHead(404).end();
    return;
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
    res.end(readFileSync(file));
  } catch {
    res.writeHead(404).end();
  }
});

server.listen(Number(process.env.PORT || 4173), '127.0.0.1');
