import { $, esc } from '../core/utils.js';
import { go } from '../core/router.js';

function showBankLoading() {
  $('#app').innerHTML = '<main class="home" role="status" aria-live="polite"><h1>Đang tải bộ câu hỏi…</h1><p class="lead">Vui lòng chờ trong giây lát.</p></main>';
}

function showBankError(cert, error, retry) {
  $('#app').innerHTML = `<main class="home" role="alert">
    <h1>Không thể tải bộ câu hỏi</h1>
    <p class="lead">Vui lòng kiểm tra kết nối hoặc thử tải lại. Trang này cần được mở qua HTTP(S), không phải trực tiếp bằng file://.</p>
    <p class="sub">${esc(error.message || 'Không rõ nguyên nhân')}</p>
    <div class="actions"><button class="btn primary" id="retry-bank">Thử lại</button><button class="btn" id="back-home">Về trang chủ</button></div>
  </main>`;
  $('#retry-bank').onclick = retry;
  $('#back-home').onclick = () => go('#/');
}

export { showBankLoading, showBankError };
