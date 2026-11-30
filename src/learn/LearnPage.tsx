import { Eye, EyeOff, ListOrdered, ListRestart, RefreshCw, RotateCcw, Shuffle } from 'lucide-react';
import type { CSSProperties } from 'react';

import { sizes, topicOptions } from '../catalog/selectors.ts';
import type { Certificate, QuestionBank, LearnSession } from '../catalog/types';
import type { SessionStore } from '../core/session-store';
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
import { Topbar, QuestionMap, Progress } from '../ui/PracticeLayout';
import { QuestionCard, Feedback } from '../ui/QuestionCard';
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
    changeFilter,
    reset,
    exit,
  } = model;

  return (
    <div>
      <Topbar
        cert={cert}
        count={bank.qs.length}
        mode="learn"
      >
        <LearnSettings
          bank={bank}
          model={model}
        />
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
        />
        <main className={practiceMainClass + ' mx-auto w-full max-w-[1240px] min-[901px]:gap-2'}>
          <div
            className={practiceMainClass + ' min-[901px]:gap-2'}
            id="main-slot"
          >
            {!q ? (
              <Card className={questionPanelClass}>
                <h3>Không có câu hỏi phù hợp</h3>
                <p className="sub text-sm text-muted">
                  Hãy đổi domain hoặc bộ lọc ghi nhớ để tiếp tục.
                </p>
                <Button
                  className={buttonClass()}
                  id="memory-all"
                  onClick={() => changeFilter('all')}
                >
                  Tất cả câu hỏi
                </Button>
              </Card>
            ) : (
              <>
                <div className="stats flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card p-3 min-[901px]:gap-1.5 min-[901px]:px-3 min-[901px]:py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold tabular-nums">
                      {st.ok + st.ko}/{n} đã học
                    </span>
                    <div className="flex flex-wrap items-center gap-3 tabular-nums">
                      <span className="text-ok">Đúng {st.ok}</span>
                      <span className="text-bad">Sai {st.ko}</span>
                      <span className="text-muted">Còn {st.left}</span>
                    </div>
                  </div>
                  <Progress value={((st.ok + st.ko) / n) * 100} />
                  {s.retry && (
                    <Button
                      className={buttonClass()}
                      id="btn-retry-exit"
                      onClick={exit}
                    >
                      Quay lại toàn bộ câu hỏi
                    </Button>
                  )}
                </div>
                <Card
                  ref={card}
                  className={questionPanelClass + ' scroll-mt-20'}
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
          title="Làm lại từ đầu?"
          confirmLabel="Làm lại"
          danger
          onCancel={() => setConfirmReset(false)}
          onConfirm={reset}
        >
          Tiến độ lượt học này sẽ bị xóa; thống kê ghi nhớ dài hạn vẫn được giữ.{' '}
          {s.shuffle ? 'Thứ tự câu hỏi sẽ được xáo trộn lại.' : 'Thứ tự câu hỏi quay về mặc định.'}
        </ConfirmDialog>
      )}
    </div>
  );
}

type LearnModel = ReturnType<typeof useLearnSession>;

function LearnSettings({ bank, model }: { bank: QuestionBank; model: LearnModel }) {
  const { s, language, setLanguage, reveal, setReveal, setPeek, setConfirmReset, reorder, reset } =
    model;
  const { st, retry } = model;

  return (
    <>
      <div className="grid min-w-0 gap-3 min-[1200px]:grid-cols-[150px_90px_140px] min-[1200px]:items-center min-[1200px]:gap-2 min-[1440px]:grid-cols-[180px_100px_160px] min-[1200px]:[&_[data-select-label]]:sr-only">
        <Select
          id="topic-filter"
          label="Domain"
          value={s.topic || ''}
          options={topicOptions(bank)}
          onValueChange={(topic) => reorder(s.shuffle, { topic }, true)}
        />
        <Select
          id="question-count"
          label="Số câu"
          value={s.size || 'ALL'}
          options={sizes.map((size) => ({
            value: size,
            label: size === 'ALL' ? 'Tất cả' : size + ' câu',
          }))}
          onValueChange={(size) => reorder(s.shuffle, { size }, true)}
        />
        <LearnMemoryFilter model={model} />
      </div>
      <div className="grid min-w-0 gap-3 border-t border-border pt-3 min-[1200px]:flex min-[1200px]:items-center min-[1200px]:gap-2 min-[1200px]:border-t-0 min-[1200px]:pt-0">
        <div className="grid gap-1.5">
          <span className="text-xs font-medium text-muted-foreground min-[1200px]:sr-only">
            Ngôn ngữ
          </span>
          <div
            className="seg grid w-full auto-cols-fr grid-flow-col gap-0.5 rounded-lg bg-surface-alt p-1"
            title="Ngôn ngữ câu hỏi"
          >
            {(['en', 'vi', 'both'] as const).map((lang) => (
              <button
                key={lang}
                data-lang={lang}
                aria-pressed={language === lang}
                className={segmentClass(language === lang, 'min-[1200px]:px-1')}
                onClick={() => {
                  setLanguage(lang);
                  setPeek(null);
                }}
              >
                {lang === 'both' ? 'EN+VI' : lang.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-1.5">
          <span className="text-xs font-medium text-muted-foreground min-[1200px]:sr-only">
            Thứ tự
          </span>
          <div
            className="seg grid w-full auto-cols-fr grid-flow-col gap-1 rounded-lg bg-surface-alt p-1"
            title="Thứ tự câu hỏi"
          >
            <button
              data-order="seq"
              aria-pressed={!s.shuffle}
              className={segmentClass(!s.shuffle, 'min-[1200px]:px-2')}
              title="Thứ tự gốc"
              aria-label="Thứ tự gốc"
              onClick={() => reorder(false)}
            >
              <ListOrdered
                className="size-4"
                aria-hidden="true"
              />
              <span className="ml-1 min-[1200px]:sr-only">Thứ tự gốc</span>
            </button>
            <button
              data-order="rnd"
              aria-pressed={s.shuffle}
              className={segmentClass(s.shuffle, 'min-[1200px]:px-2')}
              title="Xáo trộn"
              aria-label="Xáo trộn"
              onClick={() => reorder(true)}
            >
              <Shuffle
                className="size-4"
                aria-hidden="true"
              />
              <span className="ml-1 min-[1200px]:sr-only">Xáo trộn</span>
            </button>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 border-t border-border pt-3 min-[1200px]:flex min-[1200px]:items-center min-[1200px]:gap-1 min-[1200px]:border-t-0 min-[1200px]:border-l min-[1200px]:pt-0 min-[1200px]:pl-2 [&>button]:min-w-0 [&>button]:whitespace-normal min-[1200px]:[&>button]:size-9 min-[1200px]:[&>button]:px-0">
        <Button
          className={buttonClass(
            reveal ? 'primary' : 'default',
            'min-h-11 w-full min-[1200px]:min-h-9 px-2 sm:min-h-9',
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
          <span className="min-[1200px]:sr-only">{reveal ? 'Ẩn đáp án' : 'Hiện đáp án'}</span>
        </Button>
        <Button
          className={buttonClass('default', 'min-h-11 w-full min-[1200px]:min-h-9')}
          id="btn-reshuffle"
          aria-label="Trộn lại"
          title="Xáo trộn lại câu hỏi và các lựa chọn (giữ tiến độ)"
          onClick={() => reorder(true, {}, true)}
        >
          <Shuffle
            className="size-4"
            aria-hidden="true"
          />
          <span className="min-[1200px]:sr-only">Trộn lại</span>
        </Button>
        <Button
          className={buttonClass('default', 'min-h-11 w-full min-[1200px]:min-h-9')}
          id="btn-reset"
          aria-label="Làm lại từ đầu"
          title="Làm lại từ đầu"
          onClick={() =>
            Object.keys(s.checked).length || Object.keys(s.ans).length
              ? setConfirmReset(true)
              : reset()
          }
        >
          <RotateCcw
            className="size-4"
            aria-hidden="true"
          />
          <span className="min-[1200px]:sr-only">Làm lại</span>
        </Button>
        <Button
          className={buttonClass('default', 'min-h-11 w-full min-[1200px]:min-h-9')}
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
          <span className="min-[1200px]:sr-only">Làm lại câu sai ({st.ko})</span>
        </Button>
        <Button
          variant="outline"
          id="memory-new-round"
          aria-label="Lượt mới"
          title="Bắt đầu lượt ghi nhớ mới"
          className="min-h-11 min-[1200px]:min-h-9"
          onClick={() => model.changeFilter(s.memoryFilter)}
        >
          <RefreshCw
            className="size-4"
            aria-hidden="true"
          />
          <span className="min-[1200px]:sr-only">Lượt mới</span>
        </Button>
      </div>
    </>
  );
}

function LearnMemoryFilter({ model }: { model: LearnModel }) {
  const { s, memoryOptions, changeFilter } = model;

  return (
    <div className="min-w-0">
      <Select
        id="memory-filter"
        label="Mức độ ghi nhớ"
        value={s.memoryFilter || 'all'}
        options={memoryOptions}
        onValueChange={changeFilter}
      />
    </div>
  );
}
