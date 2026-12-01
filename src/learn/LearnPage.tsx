import { Eye, EyeOff, ListOrdered, ListRestart, RefreshCw, Shuffle } from 'lucide-react';
import type { CSSProperties } from 'react';

import type { Certificate, QuestionBank, LearnSession } from '../catalog/types';
import type { SessionStore } from '../core/session-store';
import { ExamDeadline } from '../memory/ExamDeadline';
import { hasPriorityFilter } from '../memory/memory-view';
import { MemoryOverviewDialog } from '../memory/MemoryOverviewDialog';
import { MemoryTag } from '../memory/MemoryTag';
import {
  buttonClass,
  segmentClass,
  learnLayoutClass,
  practiceMainClass,
  questionPanelClass,
} from '../ui/classes';
import { Button } from '../ui/components/button';
import { Card } from '../ui/components/card';
import { Select } from '../ui/components/select';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Icon } from '../ui/Icon';
import { Topbar, QuestionMap } from '../ui/PracticeLayout';
import { QuestionCard, Feedback } from '../ui/QuestionCard';
import { selectedDomains, selectedMemoryFilters } from './learn-session';
import { LearnFilterDialog } from './LearnFilterDialog';
import { useLearnSession } from './useLearnSession';

export function LearnPage({
  cert,
  bank,
  session: s,
  store,
}: {
  cert: Certificate;
  bank: QuestionBank;
  session: LearnSession;
  store: SessionStore<LearnSession>;
}) {
  const model = useLearnSession(bank, s, store);
  const {
    q,
    id,
    n,
    selected,
    checked,
    st,
    items,
    language,
    reveal,
    peek,
    setPeek,
    confirmReset,
    setConfirmReset,
    mapOpen,
    setMapOpen,
    card,
    go,
    select,
    check,
    applyFilters,
    reset,
  } = model;

  return (
    <div>
      <Topbar
        cert={cert}
        count={bank.qs.length}
        mode="learn"
        actions={<LearnQuickActions model={model} />}
      >
        <LearnSettings model={model} />
      </Topbar>
      <div
        className={learnLayoutClass}
        style={{ '--accent': cert.accent } as CSSProperties}
      >
        <QuestionMap
          items={items}
          current={s.idx}
          onGo={go}
          open={mapOpen}
          setOpen={setMapOpen}
          header={
            <LearnFilterDialog
              bank={bank}
              domains={selectedDomains(bank, s)}
              memoryFilters={selectedMemoryFilters(s)}
              deadline={s.examDeadline}
              onApply={applyFilters}
            />
          }
        />
        <main className={practiceMainClass + ' mx-auto w-full max-w-[1240px] min-[901px]:gap-2'}>
          <div
            className={practiceMainClass + ' min-[901px]:gap-2'}
            id="main-slot"
          >
            <LearnProgressPanel
              bank={bank}
              model={model}
            />
            {!q ? (
              <Card className={questionPanelClass}>
                <h3>Không có câu hỏi phù hợp</h3>
                <p className="sub text-sm text-muted">
                  Hãy đổi domain hoặc bộ lọc ghi nhớ để tiếp tục.
                </p>
                <Button
                  className={buttonClass()}
                  id="memory-all"
                  onClick={() => applyFilters([], [])}
                >
                  Tất cả câu hỏi
                </Button>
              </Card>
            ) : (
              <>
                <Card
                  ref={card}
                  className={questionPanelClass + ' scroll-mt-32 sm:scroll-mt-20'}
                >
                  <QuestionCard
                    question={q}
                    number={s.idx + 1}
                    selected={selected}
                    checked={checked}
                    mode="learn"
                    showResult={checked}
                    language={language}
                    peek={peek === id}
                    onPeek={() => setPeek(peek === id ? null : id)}
                    onSelect={select}
                    memoryTag={
                      <MemoryTag
                        cert={cert.id}
                        id={id}
                        deadline={s.examDeadline}
                      />
                    }
                  />
                  {checked ? (
                    <Feedback
                      question={q}
                      selected={selected}
                      reveal={reveal}
                    />
                  ) : (
                    q.m > 1 && (
                      <div className="hint mt-3.5 text-[13px] text-muted">
                        Đã chọn {selected.length}/{q.m}
                      </div>
                    )
                  )}
                </Card>
                <div className="qfoot sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card/95 px-3 py-2 shadow-sm backdrop-blur-sm">
                  <Button
                    className={buttonClass('default', 'min-h-11 px-3')}
                    id="btn-prev"
                    disabled={s.idx === 0}
                    onClick={() => go(s.idx - 1)}
                  >
                    <Icon name="arrowL" />
                    Câu trước
                  </Button>
                  {checked ? (
                    <Button
                      className={buttonClass('primary', 'min-h-11 flex-1 sm:flex-none')}
                      id="btn-next"
                      disabled={s.idx === n - 1}
                      onClick={() => go(s.idx + 1)}
                    >
                      Câu tiếp <Icon name="arrowR" />
                    </Button>
                  ) : (
                    <Button
                      className={buttonClass(
                        'primary',
                        'min-h-11 min-w-0 flex-1 px-2 whitespace-normal sm:flex-none sm:px-3',
                      )}
                      id="btn-check"
                      disabled={selected.length !== q.m}
                      onClick={check}
                    >
                      <Icon name="check" />
                      Kiểm tra đáp án{' '}
                      <span className="kbd rounded-[5px] border border-current px-[5px] text-[11px] opacity-70 max-[760px]:hidden">
                        Enter
                      </span>
                    </Button>
                  )}
                </div>
              </>
            )}
          </div>
        </main>
      </div>
      {confirmReset && (
        <ConfirmDialog
          title="Bắt đầu lượt học mới?"
          confirmLabel="Bắt đầu lượt mới"
          danger
          onCancel={() => setConfirmReset(false)}
          onConfirm={reset}
        >
          Đáp án và kết quả của lượt hiện tại sẽ bị xóa. Danh sách câu hỏi được tạo lại theo domain
          và bộ lọc ghi nhớ hiện tại. Lịch sử ghi nhớ vẫn được giữ.
        </ConfirmDialog>
      )}
    </div>
  );
}

type LearnModel = ReturnType<typeof useLearnSession>;

function LearnProgressPanel({ bank, model }: { bank: QuestionBank; model: LearnModel }) {
  const { s, st, n, memoryOptions, setExamDeadline, changeFilter, exit } = model;
  const examRisk = memoryOptions.find((option) => option.value === 'exam-risk')?.count ?? 0;
  const completed = st.ok + st.ko;

  return (
    <section className="stats grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-1 rounded-xl border border-border bg-card px-2.5 py-1.5 min-[1200px]:grid-cols-[minmax(0,1fr)_auto_auto]">
      <ExamDeadline
        deadline={s.examDeadline}
        riskCount={examRisk}
        onChange={setExamDeadline}
        onReview={() => changeFilter('exam-risk')}
      />
      <div className="col-start-2 row-start-1 justify-self-end min-[1200px]:col-start-3">
        <MemoryOverviewDialog
          bank={bank}
          deadline={s.examDeadline}
        />
      </div>
      <div className="col-span-full flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs min-[1200px]:col-span-1 min-[1200px]:col-start-2 min-[1200px]:row-start-1 min-[1200px]:min-h-8 min-[1200px]:gap-3">
        <span className="font-semibold tabular-nums">
          {completed}/{n} đã học
        </span>
        <div className="flex flex-wrap items-center gap-2 tabular-nums">
          <span className="text-ok">Đúng {st.ok}</span>
          <span className="text-bad">Sai {st.ko}</span>
          <span className="text-muted">Còn {st.left}</span>
        </div>
      </div>
      <div
        role="progressbar"
        aria-label="Tiến độ lượt học"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={n ? (completed / n) * 100 : 0}
        aria-valuetext={`${completed}/${n} đã học, đúng ${st.ok}, sai ${st.ko}, còn ${st.left}`}
        className="col-span-full flex h-1.5 w-full overflow-hidden rounded-full bg-secondary"
      >
        <div
          data-progress="correct"
          className="h-full shrink-0 bg-ok transition-[width] motion-reduce:transition-none"
          style={{ width: `${n ? (st.ok / n) * 100 : 0}%` }}
        />
        <div
          data-progress="incorrect"
          className="h-full shrink-0 bg-bad transition-[width] motion-reduce:transition-none"
          style={{ width: `${n ? (st.ko / n) * 100 : 0}%` }}
        />
      </div>
      {s.retry && (
        <Button
          className={buttonClass('default', 'col-span-full')}
          id="btn-retry-exit"
          onClick={exit}
        >
          Quay lại toàn bộ câu hỏi
        </Button>
      )}
    </section>
  );
}

function LearnQuickActions({ model }: { model: LearnModel }) {
  const { s, reveal, setReveal, setPeek, reorder, st, retry, setConfirmReset, reset } = model;
  const priorityOrder = hasPriorityFilter(selectedMemoryFilters(s));

  return (
    <>
      <Button
        className={buttonClass('default', 'min-h-11 flex-1 px-2 sm:min-h-9 sm:flex-none')}
        id="btn-reshuffle"
        aria-label={priorityOrder ? 'Trộn đáp án' : 'Trộn lại thứ tự'}
        title={
          priorityOrder
            ? 'Trộn đáp án, giữ thứ tự ưu tiên ôn tập và tiến độ'
            : 'Tạo thứ tự câu hỏi và đáp án ngẫu nhiên mới, giữ tiến độ'
        }
        onClick={() => reorder(true, {}, true)}
      >
        <Shuffle
          className="size-4"
          aria-hidden="true"
        />
        <span className="max-[399px]:sr-only">
          {priorityOrder ? 'Trộn đáp án' : 'Trộn lại thứ tự'}
        </span>
      </Button>
      <Button
        className={buttonClass('default', 'min-h-11 flex-1 px-2 sm:min-h-9 sm:flex-none')}
        id="btn-retry"
        disabled={!st.ko}
        aria-label={`Làm lại câu sai (${st.ko})`}
        title={`Làm lại câu sai (${st.ko})`}
        onClick={retry}
      >
        <ListRestart
          className="size-4"
          aria-hidden="true"
        />
        <span className="max-[399px]:sr-only">
          Câu sai <span className="tabular-nums">({st.ko})</span>
        </span>
      </Button>
      <Button
        className={buttonClass(
          reveal ? 'primary' : 'default',
          'min-h-11 flex-1 px-2 sm:min-h-9 sm:flex-none',
        )}
        id="btn-reveal"
        aria-pressed={reveal}
        aria-label={reveal ? 'Ẩn đáp án' : 'Hiện đáp án'}
        title={reveal ? 'Ẩn đáp án' : 'Hiện đáp án và giải thích'}
        onClick={() => {
          setReveal(!reveal);
          setPeek(null);
        }}
      >
        {reveal ? (
          <EyeOff
            className="size-4"
            aria-hidden="true"
          />
        ) : (
          <Eye
            className="size-4"
            aria-hidden="true"
          />
        )}
        <span className="max-[399px]:sr-only">{reveal ? 'Ẩn đáp án' : 'Hiện đáp án'}</span>
      </Button>
      <Button
        className={buttonClass('default', 'min-h-11 flex-1 px-2 sm:min-h-9 sm:flex-none')}
        id="btn-reset"
        aria-label="Bắt đầu lượt học mới"
        title="Bắt đầu lượt học mới — xóa tiến độ lượt hiện tại, giữ lịch sử ghi nhớ"
        onClick={() => {
          if (Object.keys(s.checked).length || Object.keys(s.ans).length) setConfirmReset(true);
          else reset();
        }}
      >
        <RefreshCw
          className="size-4"
          aria-hidden="true"
        />
        <span className="max-[1023px]:sr-only">Lượt học mới</span>
      </Button>
    </>
  );
}

function LearnSettings({ model }: { model: LearnModel }) {
  const { s, language, setLanguage, setPeek, reorder } = model;

  return (
    <>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <Select
          id="language-select"
          label="Ngôn ngữ"
          value={language}
          options={[
            { value: 'en', label: 'English' },
            { value: 'vi', label: 'Tiếng Việt' },
            { value: 'both', label: 'English + Tiếng Việt' },
          ]}
          onValueChange={(value) => {
            if (value === 'en' || value === 'vi' || value === 'both') {
              setLanguage(value);
              setPeek(null);
            }
          }}
        />
        <div className="grid gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">Thứ tự câu hỏi</span>
          <div
            className="seg grid w-full auto-cols-fr grid-flow-col gap-1 rounded-lg bg-surface-alt p-1"
            title="Thứ tự câu hỏi"
          >
            <button
              data-order="seq"
              aria-pressed={!s.shuffle}
              className={segmentClass(!s.shuffle, 'px-2')}
              title="Theo đề gốc"
              aria-label="Theo đề gốc"
              onClick={() => reorder(false)}
            >
              <ListOrdered
                className="size-4"
                aria-hidden="true"
              />
              <span className="ml-1">Theo đề gốc</span>
            </button>
            <button
              data-order="rnd"
              aria-pressed={s.shuffle}
              className={segmentClass(s.shuffle, 'px-2')}
              title="Ngẫu nhiên"
              aria-label="Ngẫu nhiên"
              onClick={() => reorder(true)}
            >
              <Shuffle
                className="size-4"
                aria-hidden="true"
              />
              <span className="ml-1">Ngẫu nhiên</span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
