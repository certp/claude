import { useSyncExternalStore, type CSSProperties } from 'react';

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

const desktopQuery = '(min-width: 1200px)';

function subscribeDesktop(listener: () => void) {
  const query = window.matchMedia(desktopQuery);
  query.addEventListener('change', listener);

  return () => query.removeEventListener('change', listener);
}

const isDesktop = () => window.matchMedia(desktopQuery).matches;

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
  const desktop = useSyncExternalStore(subscribeDesktop, isDesktop, () => false);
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
    <div className="min-[1200px]:flex min-[1200px]:h-dvh min-[1200px]:flex-col min-[1200px]:overflow-hidden">
      <Topbar
        cert={cert}
        count={bank.qs.length}
        mode="learn"
      >
        {!desktop && (
          <LearnSettings
            cert={cert}
            bank={bank}
            model={model}
          />
        )}
      </Topbar>
      <div
        className={learnLayoutClass}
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
        <main
          className={
            practiceMainClass +
            ' mx-auto w-full max-w-[1000px] min-[1200px]:h-full min-[1200px]:min-h-0'
          }
        >
          <div
            className={practiceMainClass + ' min-[1200px]:h-full min-[1200px]:min-h-0'}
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
                <div className="stats flex min-w-0 shrink-0 flex-col gap-2 rounded-xl border border-border bg-card p-3">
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
                  className={
                    questionPanelClass +
                    ' scroll-mt-24 min-[1200px]:min-h-0 min-[1200px]:flex-1 min-[1200px]:overflow-y-auto min-[1200px]:overscroll-contain'
                  }
                  data-question-scroll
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
                <div className="qfoot sticky bottom-0 z-10 mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border bg-card/95 py-3 backdrop-blur-sm min-[1200px]:mt-0 min-[1200px]:shrink-0 min-[1200px]:rounded-xl min-[1200px]:border min-[1200px]:px-3 sm:static">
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
        {desktop && (
          <aside
            id="desktop-learn-settings"
            aria-label="Cài đặt ôn tập"
            className="grid max-h-full min-w-0 gap-3 overflow-x-hidden overflow-y-auto overscroll-contain rounded-xl border border-border bg-card p-3 shadow-sm min-[1440px]:gap-4 min-[1440px]:p-4"
          >
            <div>
              <h2 className="text-sm font-semibold">Cài đặt ôn tập</h2>
              <p className="mt-1 text-xs text-muted-foreground">Tùy chỉnh lượt học hiện tại</p>
            </div>
            <LearnSettings
              cert={cert}
              bank={bank}
              model={model}
            />
          </aside>
        )}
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

function LearnSettings({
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
    <>
      <div className="grid min-w-0 gap-3">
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
      <div className="grid min-w-0 gap-3 border-t border-border pt-3">
        <div className="grid gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">Ngôn ngữ</span>
          <div
            className="seg grid w-full auto-cols-fr grid-flow-col gap-0.5 rounded-lg bg-surface-alt p-1"
            title="Ngôn ngữ câu hỏi"
            style={{ '--accent': cert.accent } as CSSProperties}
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
          <span className="text-xs font-medium text-muted-foreground">Thứ tự</span>
          <div
            className="seg grid w-full auto-cols-fr grid-flow-col gap-1 rounded-lg bg-surface-alt p-1"
            title="Thứ tự câu hỏi"
            style={{ '--accent': cert.accent } as CSSProperties}
          >
            <button
              data-order="seq"
              aria-pressed={!s.shuffle}
              className={segmentClass(!s.shuffle, 'min-[1200px]:px-1')}
              onClick={() => reorder(false)}
            >
              Thứ tự gốc
            </button>
            <button
              data-order="rnd"
              aria-pressed={s.shuffle}
              className={segmentClass(s.shuffle, 'min-[1200px]:px-1')}
              onClick={() => reorder(true)}
            >
              Xáo trộn
            </button>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 border-t border-border pt-3 [&>button]:min-w-0 [&>button]:px-2 [&>button]:whitespace-normal [&>button:last-child]:col-span-2">
        <Button
          className={buttonClass(
            reveal ? 'primary' : 'default',
            'min-h-11 w-full min-[1200px]:min-h-9 px-2 sm:min-h-9',
          )}
          id="btn-reveal"
          aria-pressed={reveal}
          title="Hiện đáp án và giải thích cho toàn bộ câu hỏi"
          onClick={() => {
            setReveal(!reveal);
            setPeek(null);
          }}
        >
          <Icon name="check" />
          <span>{reveal ? 'Đang hiện đáp án' : 'Hiện đáp án'}</span>
        </Button>
        <Button
          className={buttonClass('default', 'min-h-11 w-full min-[1200px]:min-h-9')}
          id="btn-reshuffle"
          title="Xáo trộn lại câu hỏi và các lựa chọn (giữ tiến độ)"
          onClick={() => reorder(true, {}, true)}
        >
          <Icon name="shuffle" />
          <span>Trộn lại</span>
        </Button>
        <Button
          className={buttonClass('default', 'min-h-11 w-full min-[1200px]:min-h-9')}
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
          className={buttonClass('default', 'min-h-11 w-full min-[1200px]:min-h-9')}
          id="btn-retry"
          disabled={!st.ko}
          title="Chỉ làm lại những câu bạn đã trả lời sai"
          onClick={retry}
        >
          <Icon name="reset" />
          Làm lại câu sai ({st.ko})
        </Button>
      </div>
    </>
  );
}

function LearnMemoryFilter({ model }: { model: LearnModel }) {
  const { s, memoryOptions, changeFilter } = model;

  return (
    <div className="grid min-w-0 gap-2">
      <Select
        id="memory-filter"
        label="Mức độ ghi nhớ"
        value={s.memoryFilter || 'all'}
        options={memoryOptions}
        onValueChange={changeFilter}
      />
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">Lịch sử ghi nhớ luôn được giữ.</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          id="memory-new-round"
          onClick={() => changeFilter(s.memoryFilter)}
        >
          Lượt mới
        </Button>
      </div>
    </div>
  );
}
