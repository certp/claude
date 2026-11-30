import type { CSSProperties } from 'react';
import React from 'react';

import { BLUEPRINTS } from '../catalog/certificates.ts';
import { examCount, examSizeOptions } from '../catalog/selectors.ts';
import type { Certificate, QuestionBank, ExamIntroSession } from '../catalog/types';
import { buttonClass } from '../ui/classes';
import { Button } from '../ui/components/button';
import { Card } from '../ui/components/card';
import { Select } from '../ui/components/select';
import { Icon } from '../ui/Icon';
import { examSelection, examPools, normalizeExamDomains, examDomainQuotas } from './sampling.ts';
import { passMark } from './scoring.ts';

export function ExamIntro({
  cert: c,
  bank,
  session: s,
  onDomainsChange,
  onSizeChange,
  onStart,
}: {
  cert: Certificate;
  bank: QuestionBank;
  session: ExamIntroSession;
  onDomainsChange: (domains: string[]) => void;
  onSizeChange: (size: string) => void;
  onStart: () => void;
}) {
  const choice = s.size || 'OFFICIAL',
    scope = examSelection(bank, s.domains, s.topic);
  const { total, domains, all } = scope;
  const n = examCount(choice, total, c.id),
    quota = examDomainQuotas(c.id, n, scope),
    pools = examPools(bank);

  return (
    <div
      className="layout single mx-auto grid max-w-[1440px] grid-cols-[minmax(0,1fr)] items-start gap-5 p-5 max-[900px]:grid-cols-1 max-[900px]:p-3.5 max-[760px]:grid-cols-[minmax(0,1fr)] max-[760px]:gap-2.5 max-[760px]:p-2.5"
      style={{ '--accent': c.accent } as CSSProperties}
    >
      <main className="main flex min-w-0 flex-col gap-4 max-[760px]:gap-2.5">
        <Card className="panel hero flex flex-col items-center gap-4 rounded-2xl border border-border bg-card p-5 text-center shadow-sm max-[760px]:p-4 min-[1440px]:p-8 [&_h2]:text-[clamp(22px,3.5vw,30px)] [&_p]:m-0 [&_p]:max-w-[560px] [&_p]:text-muted">
          <div
            className="badge grid h-12 min-w-12 place-items-center rounded-xl bg-accent px-2.5 text-sm font-bold tracking-[.02em] whitespace-nowrap text-white"
            style={{ background: c.accent }}
          >
            {c.code}
          </div>
          <h2>Thi thử {c.name}</h2>
          <div className="grid w-full min-w-0 items-start gap-5 text-left min-[1440px]:gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-5">
            <section
              id="exam-setup-domains"
              className="grid min-w-0 gap-4"
            >
              <fieldset className="exam-domains w-full min-w-0 rounded-[14px] border border-line p-3.5 text-left [&_legend]:px-1.5 [&_legend]:font-bold">
                <legend>Domain thi</legend>
                <div className="exam-domain-toolbar mb-4 flex flex-wrap items-center gap-3 [&>span]:flex-[1_1_160px] [&>span]:text-[13px] [&>span]:text-muted">
                  <span>
                    {domains.length} domain đã chọn · {total} câu
                  </span>
                  <Button
                    type="button"
                    className={buttonClass()}
                    id="exam-select-all"
                    onClick={() => onDomainsChange(normalizeExamDomains(bank))}
                  >
                    Chọn tất cả
                  </Button>
                  <Button
                    type="button"
                    className={buttonClass()}
                    id="exam-clear-all"
                    onClick={() => onDomainsChange([])}
                  >
                    Bỏ chọn hết
                  </Button>
                </div>
                <div className="exam-domain-grid grid grid-cols-[repeat(auto-fit,minmax(min(100%,270px),1fr))] gap-3">
                  {BLUEPRINTS[bank.cert].domains.map((d) => (
                    <label
                      key={d.id}
                      className="exam-domain-option flex min-h-12 cursor-pointer items-center gap-2.5 rounded-[10px] border border-line p-2.5 has-checked:border-primary has-checked:bg-primary-soft has-checked:ring-1 has-checked:ring-primary has-checked:[&_b]:text-primary has-disabled:cursor-default has-disabled:opacity-55 [&_b]:text-sm [&_b]:[overflow-wrap:anywhere] [&_input]:size-[18px] [&_input]:shrink-0 [&_input]:accent-primary [&_small]:text-xs [&_small]:text-muted [&_span]:grid [&_span]:min-w-0 [&_span]:gap-[3px]"
                    >
                      <input
                        type="checkbox"
                        data-exam-domain={d.id}
                        checked={domains.includes(d.id)}
                        disabled={!pools[d.id].length}
                        onChange={(e) =>
                          onDomainsChange(
                            e.target.checked
                              ? [...domains, d.id]
                              : domains.filter((id: string) => id !== d.id),
                          )
                        }
                      />
                      <span>
                        <b>
                          D{d.id.slice(1)} · {d.vi}
                        </b>
                        <small>
                          {pools[d.id].length} câu · {d.weight}% blueprint
                        </small>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {n > 0 && (
                <details
                  className="blueprint-distribution max-w-full text-left [&_summary]:cursor-pointer [&_ul]:list-disc [&_ul]:pl-6"
                  open={!all}
                >
                  <summary>Phân bổ {n} câu theo domain</summary>
                  <ul>
                    {BLUEPRINTS[bank.cert].domains
                      .filter((d) => domains.includes(d.id))
                      .map((d) => (
                        <li key={d.id}>
                          D{d.id.slice(1)} · {d.vi}: {quota[d.id]} câu
                        </li>
                      ))}
                  </ul>
                </details>
              )}
            </section>
            <section
              id="exam-setup-summary"
              className="grid min-w-0 gap-4 rounded-xl border border-border bg-surface-alt p-4 lg:sticky lg:top-[76px] lg:p-5"
            >
              <h3 className="text-base font-semibold">Cấu hình lượt thi</h3>
              <div className="w-full max-w-[760px] text-left">
                <Select
                  id="question-count"
                  label="Số câu"
                  value={choice}
                  options={examSizeOptions(c.id, all)}
                  onValueChange={onSizeChange}
                />
              </div>
              <p role="status">
                {!n
                  ? 'Chọn ít nhất một domain có câu hỏi để bắt đầu thi.'
                  : n === total
                    ? `Dùng toàn bộ ${total} câu trong các domain đã chọn; tỷ lệ theo ngân hàng câu hỏi.`
                    : domains.length === 1
                      ? `Thi riêng domain đã chọn: ${n}/${total} câu ngẫu nhiên.`
                      : all
                        ? `Chọn ngẫu nhiên ${n} câu theo trọng số của Anthropic (blueprint trước 07/12/2026).`
                        : `Trộn ${n} câu từ ${domains.length} domain theo trọng số tương đối; mỗi domain có ít nhất một câu khi đủ số lượng. Đây là bài luyện tập tùy chỉnh.`}
              </p>
              {c.id === 'ccap' && (
                <p className="sub text-sm text-muted">
                  Đáp án từ nguồn chưa được kiểm chứng. Nếu domain thiếu câu hỏi, số câu còn thiếu
                  được phân bổ sang các domain khác; đề mô phỏng có thể lệch trọng số chính thức.
                </p>
              )}
              <p className="sub text-sm text-muted">
                Mục tiêu 80% chỉ dùng để tự đánh giá khi luyện tập. Anthropic chấm theo scaled score
                và không công bố công thức quy đổi từ tỷ lệ đúng.
              </p>
              <p className="sub text-sm text-muted">
                <a
                  className="text-primary underline"
                  href={BLUEPRINTS[bank.cert].source}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Exam Guide chính thức (November 2026)
                </a>
              </p>
              <div className="rules grid w-full min-w-0 grid-cols-3 gap-2 text-center [overflow-wrap:anywhere]">
                <div className="rule min-w-0 rounded-xl bg-card p-3.5 max-[760px]:px-[3px] max-[760px]:py-2 [&_b]:block [&_b]:text-2xl [&_b]:text-accent [&_span]:text-[13px] [&_span]:text-muted max-[760px]:[&_span]:text-xs">
                  <b>{n}</b>
                  <span>câu hỏi ngẫu nhiên</span>
                </div>
                <div className="rule min-w-0 rounded-xl bg-card p-3.5 max-[760px]:px-[3px] max-[760px]:py-2 [&_b]:block [&_b]:text-2xl [&_b]:text-accent [&_span]:text-[13px] [&_span]:text-muted max-[760px]:[&_span]:text-xs">
                  <b>≥ {passMark(n)}</b>
                  <span>câu đúng theo mục tiêu luyện tập</span>
                </div>
                <div className="rule min-w-0 rounded-xl bg-card p-3.5 max-[760px]:px-[3px] max-[760px]:py-2 [&_b]:block [&_b]:text-2xl [&_b]:text-accent [&_span]:text-[13px] [&_span]:text-muted max-[760px]:[&_span]:text-xs">
                  <b>80%</b>
                  <span>Mục tiêu luyện tập (không phải điểm chuẩn Anthropic)</span>
                </div>
              </div>
              <Button
                className={buttonClass(
                  'accent',
                  'lg min-h-12 w-full max-w-[760px] rounded-xl px-6 py-3 text-base',
                )}
                id="btn-start"
                disabled={!n}
                onClick={onStart}
              >
                <Icon name="play" />
                Bắt đầu thi
              </Button>
            </section>
          </div>
        </Card>
      </main>
    </div>
  );
}
