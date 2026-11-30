import type { CSSProperties } from 'react';

import { sizes, topicOptions } from '../catalog/selectors.ts';
import type { Certificate, QuestionBank, LearnSession } from '../catalog/types';
import type { SessionStore } from '../core/session-store';
import { MemoryTag } from '../memory/MemoryTag';
import {
  buttonClass,
  segmentClass,
  practiceLayoutClass,
  practiceMainClass,
  questionPanelClass,
} from '../ui/classes';
import { Button } from '../ui/components/button';
import { Card } from '../ui/components/card';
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
    <>
      <LearnToolbar
        cert={cert}
        bank={bank}
        model={model}
      />
      <div
        className={practiceLayoutClass}
        style={{ '--accent': cert.accent } as CSSProperties}
      >
        <QuestionMap
          items={items}
          current={s.idx}
          count={`${st.ok + st.ko}/${n}`}
          onGo={go}
          open={mapOpen}
          setOpen={setMapOpen}
        />
        <main className={practiceMainClass}>
          <div
            className={practiceMainClass}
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
                <div className="stats flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card p-3 sm:px-4">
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
                  className={questionPanelClass + ' scroll-mt-24'}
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
                  <div className="qfoot sticky bottom-0 z-10 -mx-3.5 mt-5 flex items-center justify-between gap-2 border-t border-border bg-card/95 px-3.5 py-3 backdrop-blur-sm sm:static sm:mx-0 sm:px-0">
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
                        className={buttonClass('primary', 'min-h-11 flex-1 px-3 sm:flex-none')}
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
                </Card>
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
    </>
  );
}

type LearnModel = ReturnType<typeof useLearnSession>;

function LearnToolbar({
  cert,
  bank,
  model,
}: {
  cert: Certificate;
  bank: QuestionBank;
  model: LearnModel;
}) {
  const { s, language, setLanguage, reveal, setReveal, setPeek, setConfirmReset, reorder, reset } =
    model;
  const { st, retry } = model;

  return (
    <Topbar
      cert={cert}
      count={bank.qs.length}
      mode="learn"
    >
      <label className="topic-label grid w-full gap-1.5 text-xs font-semibold text-muted">
        Domain
        <select
          className="min-h-11 w-full min-w-0 rounded-lg border border-line bg-surface px-3 text-sm text-ink"
          id="topic-filter"
          value={s.topic || ''}
          onChange={(e) => reorder(s.shuffle, { topic: e.target.value }, true)}
        >
          {topicOptions(bank).map((o: { value: string; label: string }) => (
            <option
              key={o.value}
              value={o.value}
            >
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <label className="grid w-full gap-1.5 text-xs font-semibold text-muted">
        Số câu
        <select
          className="min-h-11 w-full min-w-0 rounded-lg border border-line bg-surface px-3 text-sm text-ink"
          id="question-count"
          value={s.size || 'ALL'}
          onChange={(e) => reorder(s.shuffle, { size: e.target.value }, true)}
        >
          {sizes.map((size) => (
            <option key={size}>{size}</option>
          ))}
        </select>
      </label>
      <div
        className="seg grid w-full auto-cols-fr grid-flow-col gap-0.5 rounded-lg bg-surface-alt p-1"
        title="Ngôn ngữ câu hỏi"
        style={{ '--accent': cert.accent } as CSSProperties}
      >
        {(['en', 'vi', 'both'] as const).map((lang) => (
          <button
            key={lang}
            data-lang={lang}
            className={segmentClass(language === lang)}
            onClick={() => {
              setLanguage(lang);
              setPeek(null);
            }}
          >
            {lang === 'both' ? 'EN+VI' : lang.toUpperCase()}
          </button>
        ))}
      </div>
      <div
        className="seg ml-2 inline-flex gap-0.5 rounded-[13px] bg-surface-alt p-1 max-[900px]:ml-0 compact:ml-0"
        title="Thứ tự câu hỏi"
        style={{ '--accent': cert.accent } as CSSProperties}
      >
        <button
          data-order="seq"
          className={segmentClass(!s.shuffle)}
          onClick={() => reorder(false)}
        >
          Thứ tự gốc
        </button>
        <button
          data-order="rnd"
          className={segmentClass(s.shuffle)}
          onClick={() => reorder(true)}
        >
          Xáo trộn
        </button>
      </div>
      <LearnMemoryFilter model={model} />
      <Button
        className={buttonClass(reveal ? 'primary' : 'default', 'min-h-11 w-full')}
        id="btn-reveal"
        title="Hiện đáp án và giải thích cho toàn bộ câu hỏi"
        onClick={() => {
          setReveal(!reveal);
          setPeek(null);
        }}
      >
        <Icon name="check" />
        <span>{reveal ? 'Ẩn đáp án' : 'Hiện đáp án'}</span>
      </Button>
      <Button
        className={buttonClass('default', 'min-h-11 w-full')}
        id="btn-reshuffle"
        title="Xáo trộn lại câu hỏi và các lựa chọn (giữ tiến độ)"
        onClick={() => reorder(true, {}, true)}
      >
        <Icon name="shuffle" />
        <span>Trộn lại</span>
      </Button>
      <Button
        className={buttonClass('default', 'min-h-11 w-full')}
        id="btn-reset"
        onClick={() =>
          Object.keys(s.checked).length || Object.keys(s.ans).length
            ? setConfirmReset(true)
            : reset()
        }
      >
        <Icon name="reset" />
        <span>Làm lại</span>
      </Button>
      <Button
        className={buttonClass('default', 'min-h-11 w-full')}
        id="btn-retry"
        disabled={!st.ko}
        title="Chỉ làm lại những câu bạn đã trả lời sai"
        onClick={retry}
      >
        <Icon name="reset" />
        Làm lại câu sai ({st.ko})
      </Button>
    </Topbar>
  );
}

function LearnMemoryFilter({ model }: { model: LearnModel }) {
  const { s, memoryOptions, changeFilter } = model;

  return (
    <Card className="memory-practice flex w-full min-w-0 flex-col gap-2 border-y border-border py-3">
      <div className="memory-practice-head flex flex-col gap-2">
        <label htmlFor="memory-filter">
          <span className="text-xs font-semibold text-muted">Mức độ ghi nhớ</span>
        </label>
        <select
          className="min-h-11 w-full min-w-0 rounded-lg border border-line bg-surface px-3 text-sm text-ink"
          id="memory-filter"
          value={s.memoryFilter || 'all'}
          onChange={(e) => changeFilter(e.target.value)}
        >
          {memoryOptions.map((o) => (
            <option
              key={o.value}
              value={o.value}
            >
              {o.label}
            </option>
          ))}
        </select>
        <Button
          type="button"
          className={buttonClass()}
          id="memory-new-round"
          onClick={() => changeFilter(s.memoryFilter)}
        >
          Lượt mới
        </Button>
      </div>
      <p className="sub text-sm text-muted">
        Kết hợp với Domain và Số câu. Đổi bộ lọc hoặc chọn Lượt mới để cập nhật danh sách; lịch sử
        vẫn được giữ.
      </p>
    </Card>
  );
}
