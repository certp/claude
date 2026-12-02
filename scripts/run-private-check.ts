import { spawnSync } from 'node:child_process';
import { stripVTControlCharacters } from 'node:util';

// Keep raw bank assertions, rendered question text and compiler excerpts out of public CI logs.
// Run the original command locally with access to the private bank for full diagnostics.
const [command, ...args] = process.argv.slice(2);
if (!command) throw new Error('Missing private check command');
const result = spawnSync(command, args, {
  encoding: 'utf8',
  maxBuffer: 16 * 1024 * 1024,
  env: process.env,
});
const output = stripVTControlCharacters((result.stdout ?? '') + '\n' + (result.stderr ?? ''));
const locations = new Set<string>();
for (const line of output.split('\n')) {
  const summary = line.trim();
  if (
    /^(?:Test Files|Tests)\s+\d+ (?:passed|failed)(?:\s*\|\s*\d+ (?:passed|failed))*\s*\(\d+\)$/.test(
      summary,
    ) ||
    /^\d+ (?:passed|failed)(?: \([\d.]+[ms]+\))?$/.test(summary) ||
    /^E2E_TIMING (?:chromium|firefox|webkit) [a-f0-9]{20} (?:passed|failed|timedOut|skipped|interrupted) \d+ms$/.test(
      summary,
    ) ||
    /^dist\/assets\/[\w.-]+\s+[\d.]+ kB(?:\s*│ gzip:\s*[\d.]+ kB)?$/.test(summary) ||
    /^PHASE3 worker bytes=\d+$/.test(summary) ||
    /^BANK7 (ccaf|ccao|ccap|ccdf) manifest=\d+(?: (?:core|(?:questions|explanations)-[a-z0-9-]+)=\d+)+$/.test(
      summary,
    ) ||
    /^PHASE3 synthetic v2=\d+ v3=\d+ v2-open-ms=[\d.]+ v3-open-ms=[\d.]+ v2-read-ms=[\d.]+ v3-read-ms=[\d.]+$/.test(
      summary,
    ) ||
    /^PASS: static SPA entry points, encrypted hashed question banks, no server output$/.test(
      summary,
    )
  ) {
    console.log(summary);
  }
  for (const match of line.matchAll(
    /(?:^|[\s(/])((?:src|tests|scripts)\/[\w./$-]+\.tsx?)(?::(\d+)(?::(\d+))?|\((\d+),(\d+)\))/g,
  )) {
    locations.add(match[1] + ':' + (match[2] ?? match[4]) + ':' + (match[3] ?? match[5] ?? '1'));
  }
}
if (result.status !== 0) {
  console.error('Private-data check failed; raw diagnostics intentionally withheld.');
  for (const location of locations) console.error(location);
  process.exitCode = result.status ?? 1;
} else {
  console.log('Private-data check passed.');
}
