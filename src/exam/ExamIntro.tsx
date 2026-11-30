import type { CSSProperties } from 'react';
import React from 'react';

import { BLUEPRINTS } from '../catalog/certificates.ts';
import { examCount, examSizeOptions } from '../catalog/selectors.ts';
import type { Certificate, QuestionBank, ExamIntroSession } from '../catalog/types';
import { buttonClass } from '../ui/classes';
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
  const practiceSets = c.id === 'ccap';
  const choice = s.size || 'OFFICIAL',
    scope = examSelection(bank, s.domains, s.topic);
  const { total, domains, all } = scope;
  const n = examCount(choice, total, c.id),
    quota = examDomainQuotas(c.id, n, scope),
    pools = examPools(bank);

  return (
    <div
      className="layout single mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)] items-start gap-5 p-5 max-[900px]:grid-cols-1 max-[900px]:p-3.5 max-[760px]:grid-cols-[minmax(0,1fr)] max-[760px]:gap-2.5 max-[760px]:p-2.5"
      style={{ '--accent': c.accent } as CSSProperties}
    >
      <main className="main flex min-w-0 flex-col gap-4 max-[760px]:gap-2.5">
        <section className="panel hero flex flex-col items-center gap-4 rounded-[16px] border border-line bg-surface p-[clamp(24px,5vw,56px)] text-center shadow-panel max-[760px]:p-[18px] [&_h2]:text-[clamp(22px,3.5vw,30px)] [&_p]:m-0 [&_p]:max-w-[560px] [&_p]:text-muted">
          <div
            className="badge grid h-[68px] min-w-[68px] place-items-center rounded-[20px] bg-accent px-2.5 text-[19px] font-extrabold tracking-[.02em] whitespace-nowrap text-white"
            style={{ background: c.accent }}
          >
            {c.code}
          </div>
          <h2>Thi thử {c.name}</h2>
          <fieldset className="exam-domains w-full max-w-[760px] min-w-0 rounded-[14px] border border-line p-3.5 text-left [&_legend]:px-1.5 [&_legend]:font-bold">
            <legend>{practiceSets ? 'Bộ đề luyện tập' : 'Domain thi'}</legend>
            <div className="exam-domain-toolbar mb-3 flex flex-wrap items-center gap-2 [&>span]:flex-[1_1_160px] [&>span]:text-[13px] [&>span]:text-muted">
              <span>
                {domains.length} {practiceSets ? 'bộ đề' : 'domain'} đã chọn · {total} câu
              </span>
              <button
                type="button"
                className={buttonClass()}
                id="exam-select-all"
                onClick={() => onDomainsChange(normalizeExamDomains(bank))}
              >
                Chọn tất cả
              </button>
              <button
                type="button"
                className={buttonClass()}
                id="exam-clear-all"
                onClick={() => onDomainsChange([])}
              >
                Bỏ chọn hết
              </button>
            </div>
            <div className="exam-domain-grid grid grid-cols-[repeat(auto-fit,minmax(min(100%,270px),1fr))] gap-2">
              {BLUEPRINTS[bank.cert].domains.map((d) => (
                <label
                  key={d.id}
                  className="exam-domain-option flex min-h-12 cursor-pointer items-center gap-2.5 rounded-[10px] border border-line p-2.5 has-checked:border-accent has-checked:bg-surface-alt has-disabled:cursor-default has-disabled:opacity-55 [&_b]:text-sm [&_b]:[overflow-wrap:anywhere] [&_input]:size-[18px] [&_input]:shrink-0 [&_input]:accent-accent [&_small]:text-xs [&_small]:text-muted [&_span]:grid [&_span]:min-w-0 [&_span]:gap-[3px]"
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
                      {practiceSets ? d.vi : `D${d.id.slice(1)} · ${d.vi}`}
                    </b>
                    <small>
                      {pools[d.id].length} câu
                      {!practiceSets && ` · ${d.weight}% blueprint`}
                    </small>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className={buttonClass()}>
            Số câu{' '}
            <select
              className="max-w-full min-w-0 rounded-lg border border-line bg-surface p-2 text-ink [font:inherit] max-[760px]:min-h-11 max-[760px]:text-base"
              id="question-count"
              value={choice}
              onChange={(e) => onSizeChange(e.target.value)}
            >
              {examSizeOptions(c.id, all).map((o) => (
                <option
                  key={o.value}
                  value={o.value}
                >
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <p role="status">
            {!n
              ? 'Chọn ít nhất một nhóm có câu hỏi để bắt đầu thi.'
              : practiceSets
                ? 'Bài luyện tập từ các bộ đề trong file nguồn; không mô phỏng blueprint chính thức của Anthropic.'
                : n === total
                  ? `Dùng toàn bộ ${total} câu trong các domain đã chọn; tỷ lệ theo ngân hàng câu hỏi.`
                  : domains.length === 1
                    ? `Thi riêng domain đã chọn: ${n}/${total} câu ngẫu nhiên.`
                    : all
                      ? `Chọn ngẫu nhiên ${n} câu theo trọng số của Anthropic (blueprint trước 07/12/2026).`
                      : `Trộn ${n} câu từ ${domains.length} domain theo trọng số tương đối; mỗi domain có ít nhất một câu khi đủ số lượng. Đây là bài luyện tập tùy chỉnh.`}
          </p>
          {n > 0 && (
            <details
              className="blueprint-distribution max-w-full text-left [&_summary]:cursor-pointer [&_ul]:list-disc [&_ul]:pl-6"
              open={!all}
            >
              <summary>Phân bổ {n} câu theo {practiceSets ? 'bộ đề' : 'domain'}</summary>
              <ul>
                {BLUEPRINTS[bank.cert].domains
                  .filter((d) => domains.includes(d.id))
                  .map((d) => (
                    <li key={d.id}>
                      {practiceSets ? d.vi : `D${d.id.slice(1)} · ${d.vi}`}: {quota[d.id]} câu
                    </li>
                  ))}
              </ul>
            </details>
          )}
          <p className="sub text-sm text-muted">
            Mục tiêu 80% chỉ dùng để tự đánh giá khi luyện tập. Anthropic chấm theo scaled score và
            không công bố công thức quy đổi từ tỷ lệ đúng.
          </p>
          {BLUEPRINTS[bank.cert].source && (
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
          )}
          <div className="rules my-2 grid w-full max-w-[640px] grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3 max-[760px]:grid-cols-3 max-[760px]:gap-[5px]">
            <div className="rule rounded-[14px] bg-surface-alt p-3.5 max-[760px]:px-[3px] max-[760px]:py-2 [&_b]:block [&_b]:text-2xl [&_b]:text-accent [&_span]:text-[13px] [&_span]:text-muted max-[760px]:[&_span]:text-xs">
              <b>{n}</b>
              <span>câu hỏi ngẫu nhiên</span>
            </div>
            <div className="rule rounded-[14px] bg-surface-alt p-3.5 max-[760px]:px-[3px] max-[760px]:py-2 [&_b]:block [&_b]:text-2xl [&_b]:text-accent [&_span]:text-[13px] [&_span]:text-muted max-[760px]:[&_span]:text-xs">
              <b>≥ {passMark(n)}</b>
              <span>câu đúng theo mục tiêu luyện tập</span>
            </div>
            <div className="rule rounded-[14px] bg-surface-alt p-3.5 max-[760px]:px-[3px] max-[760px]:py-2 [&_b]:block [&_b]:text-2xl [&_b]:text-accent [&_span]:text-[13px] [&_span]:text-muted max-[760px]:[&_span]:text-xs">
              <b>80%</b>
              <span>Mục tiêu luyện tập (không phải điểm chuẩn Anthropic)</span>
            </div>
          </div>
          <button
            className={buttonClass('accent', 'lg rounded-[14px] px-[26px] py-[13px] text-[15px]')}
            id="btn-start"
            disabled={!n}
            onClick={onStart}
          >
            <Icon name="play" />
            Bắt đầu thi
          </button>
        </section>
      </main>
    </div>
  );
}
