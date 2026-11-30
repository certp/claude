import { useStorageNotice } from '../ui/StorageNotice';
import type { Certificate, QuestionBank, LearnSession, Language, Question } from '../catalog/types';
import type { CSSProperties } from 'react';
import { buttonClass, segmentClass } from '../ui/classes';
import React, { useState } from 'react';
import { sizes, topicOptions } from '../catalog/selectors.ts';
import { displayedQuestion } from '../core/question-session.ts';
import { LS } from '../core/storage.ts';
import { same } from '../core/utils.ts';
import { memoryFilterOptions } from '../memory/memory-view.ts';
import { MemoryTag } from '../memory/MemoryTag';
import { Topbar, QuestionMap, Progress, Chip } from '../ui/PracticeLayout';
import { QuestionCard, Feedback } from '../ui/QuestionCard';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Icon } from '../ui/Icon';
import { toggleSel } from '../ui/question-card.ts';
import { useSession, useKeyboard, useQuestionNavigation } from '../ui/usePractice';
import {
  learnStats,
  checkAnswer,
  newRound,
  changeOrder,
  retryWrong,
  exitRetry,
  resetRound,
} from './learn-actions.ts';

export function LearnPage({
  cert,
  bank,
  initial,
}: {
  cert: Certificate;
  bank: QuestionBank;
  initial: LearnSession;
}) {
  const report = useStorageNotice();
  const { session: s, current, replace } = useSession(cert.id, 'learn', initial);
  const [language, setLanguage] = useState<Language>(
    () => LS.get<Language>('ccprac.v1.lang') || 'en',
  );
  const [reveal, setReveal] = useState(false);
  const [peek, setPeek] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const { mapOpen, setMapOpen, card, scroll } = useQuestionNavigation();
  const questions = bank.byId,
    n = s.order.length;
  const id = s.order[s.idx],
    q: Question | null = id ? displayedQuestion(questions[id], s) : null;
  const selected = s.ans[id] || [],
    checked = !!s.checked[id] || reveal;
  const st = learnStats(bank, s);
  const items = s.order.map((id) => ({
    id,
    m: questions[id].m,
    cls: s.checked[id] ? (same(s.ans[id] || [], questions[id].a) ? 'done' : 'bad') : '',
  }));
  function go(idx: number) {
    if (idx < 0 || idx >= current.current.order.length) return;
    setPeek(null);
    replace({ ...current.current, idx });
    scroll();
  }
  function select(key: string) {
    const state = current.current,
      active = state.order[state.idx];
    if (!active || state.checked[active] || reveal) return;
    replace({
      ...state,
      ans: { ...state.ans, [active]: toggleSel(questions[active], state.ans[active] || [], key) },
    });
  }
  function check() {
    const next = checkAnswer(bank, current.current, reveal, report);
    if (next) replace(next, false);
  }
  function reorder(rnd: boolean, patch: Partial<LearnSession> = {}, force = false) {
    replace(changeOrder(bank, { ...current.current, ...patch }, rnd, force));
    setPeek(null);
    setMapOpen(false);
  }
  function changeFilter(value?: string) {
    const next = newRound(bank, current.current, value, report);
    if (next) {
      replace(next);
      setReveal(false);
      setPeek(null);
      setMapOpen(false);
    }
  }
  function reset() {
    const next = resetRound(bank, current.current, report);
    if (next) {
      replace(next);
      setPeek(null);
      setMapOpen(false);
    }
    setConfirmReset(false);
  }
  useKeyboard((e) => {
    if (!q) return;
    if (e.key === 'ArrowRight') go(s.idx + 1);
    else if (e.key === 'ArrowLeft') go(s.idx - 1);
    else if (e.key === 'Enter') {
      e.preventDefault();
      if (checked) go(s.idx + 1);
      else check();
    } else if (/^[1-9]$/.test(e.key) && !checked && q.o[+e.key - 1]) select(q.o[+e.key - 1].k);
  }, confirmReset);
  return (
    <>
      <Topbar cert={cert} count={bank.qs.length} mode="learn">
        <label
          className={buttonClass(
            'default',
            'topic-label max-w-full max-[760px]:w-full max-[760px]:justify-between max-[760px]:whitespace-normal',
          )}
        >
          Domain{' '}
          <select
            className="min-w-0 max-w-[min(56vw,24em)] rounded-lg border border-line bg-surface p-2 text-ink [font:inherit] max-[760px]:min-h-11 max-[760px]:text-base max-[760px]:w-0 max-[760px]:max-w-full max-[760px]:flex-1"
            id="topic-filter"
            value={s.topic || ''}
            onChange={(e) => reorder(s.shuffle, { topic: e.target.value }, true)}
          >
            {topicOptions(bank).map((o: { value: string; label: string }) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label className={buttonClass()}>
          Số câu{' '}
          <select
            className="min-w-0 max-w-full rounded-lg border border-line bg-surface p-2 text-ink [font:inherit] max-[760px]:min-h-11 max-[760px]:text-base"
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
          className="seg ml-2 inline-flex gap-0.5 rounded-[13px] bg-surface-alt p-1 max-[900px]:ml-0 compact:ml-0"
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
                LS.set('ccprac.v1.lang', lang);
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
        <button
          className={buttonClass(reveal ? 'primary' : 'default')}
          id="btn-reveal"
          title="Hiện đáp án và giải thích cho toàn bộ câu hỏi"
          onClick={() => {
            setReveal(!reveal);
            setPeek(null);
          }}
        >
          <Icon name="check" />
          <span>{reveal ? 'Ẩn đáp án' : 'Hiện đáp án'}</span>
        </button>
        <button
          className={buttonClass()}
          id="btn-reshuffle"
          title="Xáo trộn lại câu hỏi và các lựa chọn (giữ tiến độ)"
          onClick={() => reorder(true, {}, true)}
        >
          <Icon name="shuffle" />
          <span>Trộn lại</span>
        </button>
        <button
          className={buttonClass()}
          id="btn-reset"
          onClick={() =>
            Object.keys(s.checked).length || Object.keys(s.ans).length
              ? setConfirmReset(true)
              : reset()
          }
        >
          <Icon name="reset" />
          <span>Làm lại</span>
        </button>
      </Topbar>
      <div
        className="layout mx-auto grid max-w-[1400px] grid-cols-[292px_minmax(0,1fr)] items-start gap-5 p-5 max-[900px]:grid-cols-1 max-[900px]:p-3.5 max-[760px]:grid-cols-[minmax(0,1fr)] max-[760px]:gap-2.5 max-[760px]:p-2.5"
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
        <main className="main flex min-w-0 flex-col gap-4 max-[760px]:gap-2.5">
          <section className="panel memory-practice rounded-[16px] border border-line bg-surface shadow-panel flex min-w-0 flex-col gap-2 px-[18px] py-3.5 max-[760px]:p-3 [&_.sub]:m-0 [&_.sub]:text-[13px]">
            <div className="memory-practice-head flex flex-wrap items-center gap-x-3.5 gap-y-2 max-[760px]:flex-col max-[760px]:items-stretch">
              <label htmlFor="memory-filter">
                <b>Luyện theo mức độ ghi nhớ</b>
              </label>
              <select
                className="min-w-0 max-w-full rounded-lg border border-line bg-surface p-2 text-ink [font:inherit] max-[760px]:min-h-11 max-[760px]:text-base flex-1"
                id="memory-filter"
                value={s.memoryFilter || 'all'}
                onChange={(e) => changeFilter(e.target.value)}
              >
                {memoryFilterOptions(bank, s.topic).map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className={buttonClass()}
                id="memory-new-round"
                onClick={() => changeFilter(s.memoryFilter)}
              >
                Lượt mới
              </button>
            </div>
            <p className="sub text-muted text-sm">
              Kết hợp với Domain và Số câu. Đổi bộ lọc hoặc chọn Lượt mới để cập nhật danh sách;
              lịch sử vẫn được giữ.
            </p>
          </section>
          <div className="main flex min-w-0 flex-col gap-4 max-[760px]:gap-2.5" id="main-slot">
            {!q ? (
              <section className="panel qcard rounded-[16px] border border-line bg-surface shadow-panel p-[clamp(18px,3vw,32px)] max-[760px]:p-[15px]">
                <h3>Không có câu hỏi phù hợp</h3>
                <p className="sub text-muted text-sm">
                  Hãy đổi domain hoặc bộ lọc ghi nhớ để tiếp tục.
                </p>
                <button
                  className={buttonClass()}
                  id="memory-all"
                  onClick={() => changeFilter('all')}
                >
                  Tất cả câu hỏi
                </button>
              </section>
            ) : (
              <>
                <div className="stats flex flex-wrap items-center gap-2.5 max-[760px]:gap-[5px] max-[760px]:[&_button:disabled]:hidden">
                  <Chip color="ok">Đúng {st.ok}</Chip>
                  <Chip color="bad">Sai {st.ko}</Chip>
                  <Chip color="gray-ink">Còn lại {st.left}</Chip>
                  <Chip>
                    {s.retry
                      ? 'Đang làm lại câu sai'
                      : s.shuffle
                        ? 'Thứ tự ngẫu nhiên'
                        : 'Thứ tự gốc'}
                  </Chip>
                  <span className="spacer flex-1 max-[760px]:hidden" />
                  {s.retry && (
                    <button
                      className={buttonClass()}
                      id="btn-retry-exit"
                      onClick={() => {
                        replace(exitRetry(current.current));
                        setPeek(null);
                      }}
                    >
                      Quay lại toàn bộ câu hỏi
                    </button>
                  )}
                  <button
                    className={buttonClass(s.retry ? 'default' : 'primary')}
                    id="btn-retry"
                    disabled={!st.ko}
                    title="Chỉ làm lại những câu bạn đã trả lời sai"
                    onClick={() => {
                      replace(retryWrong(bank, current.current));
                      setPeek(null);
                      window.scrollTo(0, 0);
                    }}
                  >
                    <Icon name="reset" />
                    Làm lại câu sai ({st.ko})
                  </button>
                </div>
                <Progress value={((st.ok + st.ko) / n) * 100} />
                <section
                  ref={card}
                  className="panel qcard rounded-[16px] border border-line bg-surface shadow-panel p-[clamp(18px,3vw,32px)] max-[760px]:p-[15px]"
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
                    memoryTag={<MemoryTag cert={cert.id} id={id} />}
                  />
                  {checked ? (
                    <Feedback question={q} selected={selected} reveal={reveal} />
                  ) : (
                    q.m > 1 && (
                      <div className="hint mt-3.5 text-[13px] text-muted">
                        Đã chọn {selected.length}/{q.m}
                      </div>
                    )
                  )}
                  <div className="qfoot mt-[26px] flex flex-wrap justify-between gap-2.5 border-t border-line pt-5 max-[760px]:mt-[18px] max-[760px]:gap-1.5 max-[760px]:pt-[13px] max-[760px]:[&>button]:flex-1 max-[760px]:[&>button]:whitespace-normal max-[760px]:[&>button]:px-1.5">
                    <button
                      className={buttonClass()}
                      id="btn-prev"
                      disabled={s.idx === 0}
                      onClick={() => go(s.idx - 1)}
                    >
                      <Icon name="arrowL" />
                      Câu trước
                    </button>
                    {checked ? (
                      <button
                        className={buttonClass('primary')}
                        id="btn-next"
                        disabled={s.idx === n - 1}
                        onClick={() => go(s.idx + 1)}
                      >
                        Câu tiếp <Icon name="arrowR" />
                      </button>
                    ) : (
                      <button
                        className={buttonClass('primary')}
                        id="btn-check"
                        disabled={selected.length !== q.m}
                        onClick={check}
                      >
                        <Icon name="check" />
                        Kiểm tra đáp án{' '}
                        <span className="kbd rounded-[5px] border border-current px-[5px] text-[11px] opacity-70 max-[760px]:hidden">
                          Enter
                        </span>
                      </button>
                    )}
                  </div>
                </section>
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
