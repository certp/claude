import { createHash } from 'node:crypto';
import { appendFileSync } from 'node:fs';

import type {
  FullConfig,
  FullResult,
  Reporter,
  TestCase,
  TestResult,
} from '@playwright/test/reporter';

type Timing = { id: string; browser: string; status: string; duration: number };

function percentile(sorted: number[], fraction: number) {
  return sorted[Math.max(0, Math.ceil(sorted.length * fraction) - 1)] ?? 0;
}

// Emit only opaque test IDs, browser, status and duration. Never emit titles or bank data.
export default class TimingReporter implements Reporter {
  private timings: Timing[] = [];
  private shard = '1/1';
  private workers = 0;

  onBegin(config: FullConfig) {
    this.workers = config.workers;
    if (config.shard) this.shard = config.shard.current + '/' + config.shard.total;
    const shard = process.env.E2E_SHARD;
    if (shard && /^\d+\/\d+$/.test(shard)) this.shard = shard;
  }

  onTestEnd(test: TestCase, result: TestResult) {
    const browser = test.parent.project()?.name;
    if (browser !== 'chromium' && browser !== 'firefox' && browser !== 'webkit') return;
    const id = createHash('sha256').update(test.id).digest('hex').slice(0, 20);
    this.timings.push({ id, browser, status: result.status, duration: result.duration });
    console.log(`E2E_TIMING ${browser} ${id} ${result.status} ${result.duration}ms`);
  }

  onEnd(result: FullResult) {
    const summary = process.env.GITHUB_STEP_SUMMARY;
    if (!summary) return;
    const completed = this.timings.filter(({ status }) => status !== 'skipped');
    const durations = completed.map(({ duration }) => duration).sort((a, b) => a - b);
    const browsers = [...new Set(this.timings.map(({ browser }) => browser))].join(', ');
    const lines = [
      '### Playwright performance: ' + (browsers || 'no tests') + ' · shard ' + this.shard,
      '',
      '| Metric | Value |',
      '| --- | ---: |',
      `| Runner wall time | ${Math.round(result.duration)} ms |`,
      `| Workers | ${this.workers} |`,
      `| Completed attempts | ${completed.length} |`,
      `| Skipped | ${this.timings.length - completed.length} |`,
      `| P50 test duration | ${percentile(durations, 0.5)} ms |`,
      `| P95 test duration | ${percentile(durations, 0.95)} ms |`,
      '',
      '| Browser | Passed | Skipped | Other | Total test time |',
      '| --- | ---: | ---: | ---: | ---: |',
      ...['chromium', 'firefox', 'webkit'].flatMap((browser) => {
        const tests = this.timings.filter((timing) => timing.browser === browser);
        if (!tests.length) return [];
        const passed = tests.filter(({ status }) => status === 'passed').length;
        const skipped = tests.filter(({ status }) => status === 'skipped').length;
        const duration = tests.reduce((sum, timing) => sum + timing.duration, 0);

        return [
          `| ${browser} | ${passed} | ${skipped} | ${tests.length - passed - skipped} | ${duration} ms |`,
        ];
      }),
      '',
      '| Browser | Opaque test ID | Status | Duration |',
      '| --- | --- | --- | ---: |',
      ...completed
        .sort((a, b) => b.duration - a.duration)
        .slice(0, 5)
        .map(
          ({ browser, id, status, duration }) =>
            `| ${browser} | ${id} | ${status} | ${duration} ms |`,
        ),
      '',
      'Runner wall time includes Playwright orchestration; job step timings include external setup and teardown.',
      '',
    ];

    appendFileSync(summary, lines.join('\n') + '\n');
  }
}
