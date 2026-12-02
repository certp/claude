import { createHash } from 'node:crypto';

import type { Reporter, TestCase, TestResult } from '@playwright/test/reporter';

// Emit only opaque test IDs, browser, status and duration. Never emit titles or bank data.
export default class TimingReporter implements Reporter {
  onTestEnd(test: TestCase, result: TestResult) {
    const browser = test.parent.project()?.name;
    if (browser !== 'chromium' && browser !== 'firefox' && browser !== 'webkit') return;
    const id = createHash('sha256').update(test.id).digest('hex').slice(0, 20);
    console.log(`E2E_TIMING ${browser} ${id} ${result.status} ${result.duration}ms`);
  }
}
