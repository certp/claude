import { Eye, EyeOff, ListOrdered, RefreshCw, Shuffle } from 'lucide-react';
import type { CSSProperties } from 'react';

import { hasSolution } from '../catalog/question-reader';
import type { Certificate, ReadableQuestionBank, LearnSession } from '../catalog/types';
import type { SessionStore } from '../core/session-store';
import { hasPriorityFilter } from '../memory/memory-view';
import { MemoryTag } from '../memory/MemoryTag';
import { learnLayoutClass, practiceMainClass, questionPanelClass } from '../ui/classes';
import { Button } from '../ui/components/button';
import { Card } from '../ui/components/card';
import { Field, FieldLabel } from '../ui/components/field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/components/select';
import { ToggleGroup, ToggleGroupItem } from '../ui/components/toggle-group';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Icon } from '../ui/Icon';
import { Topbar, QuestionMap } from '../ui/PracticeLayout';
import { QuestionCard, Feedback } from '../ui/QuestionCard';
import { selectedDomains, selectedMemoryFilters } from './learn-session';
import { LearnFilterDialog } from './LearnFilterDialog';
import { LearnProgressPanel } from './LearnProgressPanel';
import { useLearnSession } from './useLearnSession';

const languageOptions = [
  { value: 'en', label: 'English' },
  { value: 'vi', label: 'Tiếng Việt' },
  { value: 'both', label: 'English + Tiếng Việt' },
];

export function LearnPage({
  cert,
  bank,
  session: s,
  store,
}: {
  cert: Certificate;
  bank: ReadableQuestionBank;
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
    pending,
    gradesPending,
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
    <div aria-busy={pending}>
      {pending && (
        <p
          role="status"
          className="sr-only"
        >
          Đang kiểm tra đáp án…
        </p>
      )}
      <div inert={pending}>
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
          <main
            className={
              practiceMainClass +
              ' mx-auto w-full max-w-[1240px] min-[901px]:gap-2 min-[1800px]:max-w-[1440px]'
            }
          >
            <div
              className={practiceMainClass + ' min-[901px]:gap-2'}
              id="main-slot"
            >
              {gradesPending ? (
                <p
                  role="status"
                  className="text-sm text-muted"
                >
                  Đang tải tiến độ…
                </p>
              ) : (
                <LearnProgressPanel
                  bank={bank}
                  model={model}
                />
              )}
              {id && !q ? (
                <Card
                  className={questionPanelClass}
                  role="status"
                >
                  Đang tải câu hỏi…
                </Card>
              ) : !q ? (
                <Card className={questionPanelClass}>
                  <h3>Không có câu hỏi phù hợp</h3>
                  <p className="sub text-sm text-muted">
                    Hãy đổi domain hoặc bộ lọc ghi nhớ để tiếp tục.
                  </p>
                  <Button
                    variant="outline"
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
                    {checked && hasSolution(q) ? (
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
                  <div className="qfoot sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 shadow-sm [&>button:disabled]:border-muted [&>button:disabled]:bg-secondary [&>button:disabled]:text-gray-ink [&>button:disabled]:opacity-100">
                    <Button
                      variant="outline"
                      className="btn min-h-11 border-muted bg-card px-3 font-semibold hover:bg-secondary"
                      id="btn-prev"
                      disabled={s.idx === 0}
                      onClick={() => go(s.idx - 1)}
                    >
                      <Icon name="arrowL" />
                      Câu trước
                    </Button>
                    {checked ? (
                      <Button
                        variant="default"
                        className="btn primary min-h-11 flex-1 font-semibold sm:flex-none"
                        id="btn-next"
                        disabled={s.idx === n - 1}
                        onClick={() => go(s.idx + 1)}
                      >
                        Câu tiếp <Icon name="arrowR" />
                      </Button>
                    ) : (
                      <Button
                        variant="default"
                        className="btn primary min-h-11 min-w-0 flex-1 px-2 font-semibold whitespace-normal sm:flex-none sm:px-3"
                        id="btn-check"
                        disabled={pending || selected.length !== q.m}
                        onClick={check}
                      >
                        <Icon name="check" />
                        {pending ? 'Đang kiểm tra…' : 'Kiểm tra đáp án'}{' '}
                        <span className="kbd rounded-[5px] border border-current px-1.5 text-[11px] max-[760px]:hidden">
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
            Đáp án và kết quả của lượt hiện tại sẽ bị xóa. Danh sách câu hỏi được tạo lại theo
            domain và bộ lọc ghi nhớ hiện tại. Lịch sử ghi nhớ vẫn được giữ.
          </ConfirmDialog>
        )}
      </div>
    </div>
  );
}

type LearnModel = ReturnType<typeof useLearnSession>;

function LearnQuickActions({ model }: { model: LearnModel }) {
  const { s, reveal, setReveal, setPeek, reorder, setConfirmReset, reset } = model;
  const priorityOrder = hasPriorityFilter(selectedMemoryFilters(s));

  return (
    <>
      <Button
        variant="outline"
        className="min-h-11 flex-1 px-2 sm:min-h-9 sm:flex-none"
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
        variant={reveal ? 'default' : 'outline'}
        className="min-h-11 flex-1 px-2 sm:min-h-9 sm:flex-none"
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
        variant="outline"
        className="min-h-11 flex-1 px-2 sm:min-h-9 sm:flex-none"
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
        <Field>
          <FieldLabel htmlFor="language-select">Ngôn ngữ</FieldLabel>
          <Select
            items={languageOptions}
            value={language}
            onValueChange={(value) => {
              if (value === 'en' || value === 'vi' || value === 'both') {
                setLanguage(value);
                setPeek(null);
              }
            }}
          >
            <SelectTrigger id="language-select">
              <SelectValue />
            </SelectTrigger>
            <SelectContent aria-label="Ngôn ngữ">
              {languageOptions.map((option) => (
                <SelectItem
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <div className="grid gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">Thứ tự câu hỏi</span>
          <ToggleGroup
            value={[s.shuffle ? 'rnd' : 'seq']}
            onValueChange={(values) => {
              if (values[0]) reorder(values[0] === 'rnd');
            }}
            aria-label="Thứ tự câu hỏi"
            className="seg grid w-full auto-cols-fr grid-flow-col gap-1 rounded-lg bg-surface-alt p-1"
            title="Thứ tự câu hỏi"
          >
            <ToggleGroupItem
              data-order="seq"
              value="seq"
              className="inline-flex min-h-10 items-center justify-center gap-1 rounded-md px-2 text-sm font-semibold text-muted hover:bg-card aria-pressed:bg-primary aria-pressed:text-primary-foreground sm:min-h-8"
              title="Theo đề gốc"
              aria-label="Theo đề gốc"
            >
              <ListOrdered
                className="size-4"
                aria-hidden="true"
              />
              <span className="ml-1">Theo đề gốc</span>
            </ToggleGroupItem>
            <ToggleGroupItem
              data-order="rnd"
              value="rnd"
              className="inline-flex min-h-10 items-center justify-center gap-1 rounded-md px-2 text-sm font-semibold text-muted hover:bg-card aria-pressed:bg-primary aria-pressed:text-primary-foreground sm:min-h-8"
              title="Ngẫu nhiên"
              aria-label="Ngẫu nhiên"
            >
              <Shuffle
                className="size-4"
                aria-hidden="true"
              />
              <span className="ml-1">Ngẫu nhiên</span>
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
      </div>
    </>
  );
}
