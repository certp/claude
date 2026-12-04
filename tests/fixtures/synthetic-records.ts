import { BLUEPRINTS } from '../../src/catalog/certificates.ts';
import type { CertId } from '../../src/catalog/types.ts';

export const SYNTHETIC_PREFIX = 'synthetic-';

export const SYNTHETIC_SEED = 109;

export const SYNTHETIC_LOCALES = ['en', 'vi', 'ja'] as const;

type Locale = (typeof SYNTHETIC_LOCALES)[number];

const scenarios = [
  {
    en: ['A warehouse robot sorts colored tiles.', 'Inspect the tile label', 'Ignore the label'],
    vi: ['Rô-bốt trong kho phân loại các ô màu.', 'Kiểm tra nhãn của ô', 'Bỏ qua nhãn'],
    ja: [
      '倉庫のロボットが色付きのタイルを仕分けます。',
      'タイルのラベルを確認する',
      'ラベルを無視する',
    ],
  },
  {
    en: [
      'A library kiosk scans fictional book tokens.',
      'Validate the book token',
      'Discard the token',
    ],
    vi: ['Máy tại thư viện quét mã sách giả lập.', 'Xác thực mã sách', 'Loại bỏ mã'],
    ja: [
      '図書館の端末が架空の書籍トークンを読み取ります。',
      '書籍トークンを検証する',
      'トークンを破棄する',
    ],
  },
  {
    en: [
      'A greenhouse sensor reports fictional temperature samples.',
      'Check the sample',
      'Skip the sample',
    ],
    vi: ['Cảm biến nhà kính gửi các mẫu nhiệt độ giả lập.', 'Kiểm tra mẫu đo', 'Bỏ qua mẫu đo'],
    ja: ['温室のセンサーが架空の温度データを送信します。', '測定値を確認する', '測定値を無視する'],
  },
  {
    en: [
      'A toy train controller routes miniature trains.',
      'Verify the route',
      'Bypass the route check',
    ],
    vi: [
      'Bộ điều khiển phân luồng tàu mô hình.',
      'Xác minh tuyến đường',
      'Bỏ qua kiểm tra tuyến đường',
    ],
    ja: [
      'おもちゃの鉄道制御装置が列車の経路を設定します。',
      '経路を検証する',
      '経路の確認を省略する',
    ],
  },
  {
    en: [
      'A fictional weather station validates measurement packets.',
      'Validate the packet',
      'Accept an unchecked packet',
    ],
    vi: [
      'Trạm thời tiết giả lập kiểm tra gói dữ liệu đo.',
      'Xác thực gói dữ liệu',
      'Chấp nhận gói chưa kiểm tra',
    ],
    ja: [
      '架空の気象観測所が測定パケットを検証します。',
      'パケットを検証する',
      '未確認のパケットを受け入れる',
    ],
  },
  {
    en: [
      'A museum display assembles a fictional inventory report.',
      'Check the inventory entry',
      'Omit the inventory check',
    ],
    vi: [
      'Màn hình bảo tàng tạo báo cáo kiểm kê giả lập.',
      'Kiểm tra mục kiểm kê',
      'Bỏ qua bước kiểm kê',
    ],
    ja: [
      '博物館の展示端末が架空の在庫レポートを作成します。',
      '在庫項目を確認する',
      '在庫確認を省略する',
    ],
  },
] as const;

const copy = {
  en: {
    fixture: 'Synthetic fixture',
    ask: 'Select the actions that perform the required check.',
    detail: 'The simulated system processes each item independently and records its status.',
    answer: 'The required checks are',
    reason: 'These actions validate the input instead of skipping verification.',
    tip: 'Look for an explicit verification step.',
  },
  vi: {
    fixture: 'Câu hỏi giả lập',
    ask: 'Chọn những thao tác thực hiện bước kiểm tra bắt buộc.',
    detail: 'Hệ thống mô phỏng xử lý riêng từng mục và ghi lại trạng thái của mục đó.',
    answer: 'Các thao tác kiểm tra cần chọn là',
    reason: 'Những thao tác này xác thực dữ liệu đầu vào thay vì bỏ qua bước kiểm tra.',
    tip: 'Tìm thao tác có bước xác minh rõ ràng.',
  },
  ja: {
    fixture: 'テスト用の架空問題',
    ask: '必要な確認を実行する操作を選択してください。',
    detail: '模擬システムは各項目を個別に処理し、その状態を記録します。',
    answer: '必要な確認操作は',
    reason: 'これらの操作は検証を省略せず、入力データを確認します。',
    tip: '明示的な確認手順に注目してください。',
  },
} as const;

function rendition(
  locale: Locale,
  index: number,
  id: string,
  choiceIds: string[],
  correct: string[],
) {
  const [scenario, valid, invalid] = scenarios[index % scenarios.length][locale];
  const text = copy[locale];
  const long = index % 11 === 3;
  const lead = text.fixture + ' ' + id + ': ' + scenario;
  const ask = text.ask;
  const details = long ? (' ' + text.detail).repeat(18) : '';
  const styles = [
    lead + details + ' ' + ask,
    '<p>' + lead + details + '</p><p><strong>' + ask + '</strong></p>',
    '<p>' +
      lead +
      details +
      '</p><ul><li>Input: A &amp; B</li><li>Status: <em>ready</em></li></ul><pre><code>count &lt; 4</code></pre><p>' +
      ask +
      '</p>',
    '<p>' +
      lead +
      details +
      '</p><ol><li><code>validate(input)</code></li><li><code>record(status)</code></li></ol><p>' +
      ask +
      '</p>',
    '<p>' +
      lead +
      details +
      '</p><blockquote><p>café · Việt · 日本語 · ＡＢＣ · ①</p></blockquote><p>' +
      ask +
      '</p>',
    '<p>' +
      lead +
      details +
      '</p><p><code>{"status":"ready","count":3}</code></p><p>' +
      ask +
      '</p>',
  ];
  const choices = Object.fromEntries(
    choiceIds.map((key) => {
      const label = (correct.includes(key) ? valid : invalid) + ' (' + key + ')';
      const value = long ? label + (' — ' + text.detail).repeat(5) : label;

      return [key, index % 7 === 2 ? '<p>' + value + '</p>' : value];
    }),
  );

  return { stem: styles[index % styles.length], choices };
}

function explanation(locale: Locale, index: number, id: string, marker: string) {
  const text = copy[locale];
  const html = '<p>' + text.answer + ' ' + marker + ' (' + id + ').</p><p>' + text.reason + '</p>';

  return {
    html:
      index % 9 === 6
        ? html + '<ul><li><code>validate(input)</code></li><li>' + text.tip + '</li></ul>'
        : html,
    ...(locale === 'en' || index % 4 === 0 ? { tip: { text: text.tip } } : {}),
  };
}

export function syntheticQuestion(cert: CertId, index: number, seed = SYNTHETIC_SEED) {
  const id = SYNTHETIC_PREFIX + cert + '-' + String(index + 1).padStart(4, '0');
  const domains = BLUEPRINTS[cert].domains;
  const domain = domains[index % domains.length].id;
  const value = (Math.imul(index + 1, 2654435761) ^ seed) >>> 0;
  const choiceIds = ['A', 'B', 'C', 'D', 'E', 'F'].slice(0, index === 0 ? 4 : 3 + (value % 4));
  const correctChoiceIds = [choiceIds[value % choiceIds.length]];
  if (index % 5 === 4) correctChoiceIds.push(choiceIds[(value + 1) % choiceIds.length]);
  const marker =
    correctChoiceIds.length === 1
      ? '[[choice:' + correctChoiceIds[0] + ']]'
      : '[[choices:' + correctChoiceIds.join(',') + ']]';

  return {
    id,
    domain,
    choiceIds,
    correctChoiceIds,
    questions: {
      en: rendition('en', index, id, choiceIds, correctChoiceIds),
      vi: rendition('vi', index, id, choiceIds, correctChoiceIds),
      ja: rendition('ja', index, id, choiceIds, correctChoiceIds),
    },
    explanations: {
      en: explanation('en', index, id, marker),
      ...(index % 17 === 16 ? {} : { vi: explanation('vi', index, id, marker) }),
      ...(index % 19 === 18 ? {} : { ja: explanation('ja', index, id, marker) }),
    },
  };
}
