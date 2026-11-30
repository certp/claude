import type { JournaledState, MemoryEvent } from './types';

export type ReportStorageError = (message: string) => void;

import { notifyStorageChange } from '../core/storage.ts';
import { flushMemoryState, commitMemoryState } from './history.ts';

function recoverMemorySession<T extends JournaledState | null>(key: string, state: T): T {
  try {
    return flushMemoryState(key, state);
  } catch {
    return state;
  } finally {
    notifyStorageChange();
  }
}

function ensureMemorySession<T extends JournaledState>(
  key: string,
  state: T,
  report: ReportStorageError = console.warn,
): T | null {
  try {
    return flushMemoryState(key, state);
  } catch {
    report(
      'Chưa lưu được thống kê. Hãy giải phóng dung lượng hoặc kiểm tra bộ nhớ trình duyệt rồi thử lại.',
    );
    return null;
  } finally {
    notifyStorageChange();
  }
}

function saveMemoryTransition<T extends object>(
  key: string,
  next: T,
  events: MemoryEvent[],
  report: ReportStorageError = console.warn,
): T | null {
  try {
    const result = commitMemoryState(key, next, events);
    if (result.pending)
      report(
        'Kết quả đã lưu nhưng thống kê đang chờ đồng bộ vào bộ nhớ cục bộ. Hãy kiểm tra dung lượng và tải lại trang hoặc thử thao tác tiếp theo.',
      );
    return result.state;
  } catch {
    report('Không thể lưu kết quả vào bộ nhớ trình duyệt. Hãy kiểm tra dung lượng và thử lại.');
    return null;
  } finally {
    notifyStorageChange();
  }
}

export { recoverMemorySession, ensureMemorySession, saveMemoryTransition };
