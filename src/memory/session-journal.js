import { flushMemoryState, commitMemoryState } from './history.js';

function recoverMemorySession(key, state) {
  try {
    return flushMemoryState(key, state);
  } catch {
    return state;
  }
}
function ensureMemorySession(key, state, report = console.warn) {
  try {
    return flushMemoryState(key, state);
  } catch {
    report(
      'Chưa lưu được thống kê. Hãy giải phóng dung lượng hoặc kiểm tra bộ nhớ trình duyệt rồi thử lại.',
    );
    return null;
  }
}
function saveMemoryTransition(key, next, events, report = console.warn) {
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
  }
}

export { recoverMemorySession, ensureMemorySession, saveMemoryTransition };
