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
import { ExamDomainPicker } from './ExamDomainPicker';
import { examSelection, examDomainQuotas } from './sampling.ts';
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
    quota = examDomainQuotas(c.id, n, scope);

  return (
    <div
      className="layout single mx-auto grid max-w-[820px] grid-cols-[minmax(0,1fr)] items-start gap-5 p-5 max-[900px]:grid-cols-1 max-[900px]:p-3.5 max-[760px]:grid-cols-[minmax(0,1fr)] max-[760px]:gap-2.5 max-[760px]:p-2.5"
      style={{ '--accent': c.accent } as CSSProperties}
    >
      <main className="main flex min-w-0 flex-col gap-4 max-[760px]:gap-2.5">
        <Card className="panel hero grid gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:gap-4 sm:p-5">
          <div>
            <h2 className="text-lg font-semibold sm:text-xl">Thi thử</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {c.name} · {c.sub}
            </p>
          </div>
          <section
            id="exam-setup-summary"
            className="grid min-w-0 gap-3"
          >
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <ExamDomainPicker
                bank={bank}
                domains={domains}
                onChange={onDomainsChange}
              />
              <Select
                id="question-count"
                label="Số câu"
                value={choice}
                options={examSizeOptions(c.id, all)}
                onValueChange={onSizeChange}
              />
            </div>
            <p
              role="status"
              className="text-xs leading-relaxed text-muted-foreground"
            >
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
            <div className="grid grid-cols-3 gap-1.5 text-center">
              {[
                { value: n, label: 'Số câu thi' },
                { value: domains.length, label: 'Domain' },
                { value: passMark(n), label: 'Đúng ≥80%' },
              ].map(({ value, label }) => (
                <div
                  key={label}
                  className="min-w-0 rounded-lg bg-card p-2"
                >
                  <p className="text-lg font-semibold tabular-nums">{value}</p>
                  <p className="text-xs text-muted-foreground">{label}</p>
                </div>
              ))}
            </div>
            <Button
              className={buttonClass(
                'accent',
                'min-h-11 w-full rounded-lg font-semibold disabled:border-muted disabled:bg-secondary disabled:text-gray-ink disabled:opacity-100',
              )}
              id="btn-start"
              disabled={!n}
              onClick={onStart}
            >
              <Icon name="play" />
              Bắt đầu thi
            </Button>
            {c.id === 'ccap' && (
              <p className="sub text-sm text-muted">
                Đáp án từ nguồn chưa được kiểm chứng. Nếu domain thiếu câu hỏi, số câu còn thiếu
                được phân bổ sang các domain khác; đề mô phỏng có thể lệch trọng số chính thức.
              </p>
            )}
            {n > 0 && (
              <details className="blueprint-distribution text-xs text-muted-foreground">
                <summary className="cursor-pointer font-medium">
                  Phân bổ {n} câu theo domain
                </summary>
                <div className="mt-2 grid gap-2">
                  {BLUEPRINTS[bank.cert].domains
                    .filter((d) => domains.includes(d.id))
                    .map((d) => (
                      <div
                        key={d.id}
                        className="flex items-center justify-between gap-2"
                      >
                        <span>{d.id.toUpperCase()} · {d.vi}</span>
                        <span className="shrink-0 font-semibold tabular-nums">{quota[d.id]} câu</span>
                      </div>
                    ))}
                </div>
              </details>
            )}
            <details className="text-xs leading-relaxed text-muted-foreground">
              <summary className="cursor-pointer font-medium">Cách chấm điểm và nguồn đề</summary>
              <div className="mt-2 grid gap-2">
                <p className="sub text-sm text-muted">
                  Mục tiêu 80% chỉ dùng để tự đánh giá khi luyện tập. Anthropic chấm theo scaled
                  score và không công bố công thức quy đổi từ tỷ lệ đúng.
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
              </div>
            </details>
          </section>
        </Card>
      </main>
    </div>
  );
}
