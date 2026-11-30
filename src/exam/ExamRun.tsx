import type { CSSProperties } from 'react';
import React, { useEffect, useState } from 'react';

import type {
  Certificate,
  QuestionBank,
  Question,
  ExamRunSession,
  ExamSession,
} from '../catalog/types';
import { displayedQuestion } from '../core/question-session.ts';
import type { SessionAction } from '../core/session-store';
import { fmtTime } from '../core/utils.ts';
import { buttonClass } from '../ui/classes';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Icon } from '../ui/Icon';
import { Topbar, QuestionMap, Progress, Chip } from '../ui/PracticeLayout';
import { toggleSel } from '../ui/question-card.ts';
import { QuestionCard } from '../ui/QuestionCard';
import { useKeyboard, useQuestionNavigation } from '../ui/usePractice';
import { exSel, exAnswered } from './exam-session.ts';

function Timer({ start }: { start: number }) {
  const [elapsed, setElapsed] = useState(() => fmtTime((Date.now() - start) / 1000));
  useEffect(() => {
    const tick = () => setElapsed(fmtTime((Date.now() - start) / 1000));

    tick();
    const handle = setInterval(tick, 1000);

    return () => clearInterval(handle);
  }, [start]);
  return (
    <span className="timer inline-flex items-center gap-1.5 rounded-[11px] bg-surface-alt px-3.5 py-2 font-bold tabular-nums">
      <Icon name="clock" />
      <span id="timer">{elapsed}</span>
    </span>
  );
}

export function ExamRun({
  cert,
  bank,
  session: s,
  update,
  onSubmit,
}: {
  cert: Certificate;
  bank: QuestionBank;
  session: ExamRunSession;
  update: (action: SessionAction<ExamSession>) => boolean;
  onSubmit: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const { mapOpen, setMapOpen, card, scroll } = useQuestionNavigation();
  const questions = bank.byId,
    id = s.ids[s.idx],
    q: Question = displayedQuestion(questions[id], s),
    n = s.ids.length;
  const selected = exSel(s, id),
    answered = exAnswered(s),
    left = n - answered;
  const items = s.ids.map((id) => ({
    id,
    m: questions[id].m,
    cls: exSel(s, id).length ? 'done' : '',
  }));

  function go(idx: number) {
    if (
      update((state) =>
        state.phase === 'run' && idx >= 0 && idx < state.ids.length ? { ...state, idx } : null,
      )
    )
      scroll();
  }

  function select(key: string) {
    update((state) => {
      if (state.phase !== 'run') return null;
      const active = state.ids[state.idx];

      return {
        ...state,
        ans: { ...state.ans, [active]: toggleSel(questions[active], exSel(state, active), key) },
      };
    });
  }

  useKeyboard((e) => {
    if (e.key === 'ArrowRight') go(s.idx + 1);
    else if (e.key === 'ArrowLeft') go(s.idx - 1);
    else if (/^[1-9]$/.test(e.key) && q.o[+e.key - 1]) select(q.o[+e.key - 1].k);
  }, confirm);
  return (
    <>
      <Topbar
        cert={cert}
        count={bank.qs.length}
        mode="exam"
      >
        <Timer start={s.start} />
        <button
          className={buttonClass('primary')}
          id="btn-submit"
          onClick={() => setConfirm(true)}
        >
          <Icon name="send" />
          Nộp bài
        </button>
      </Topbar>
      <div
        className="layout mx-auto grid max-w-[1400px] grid-cols-[292px_minmax(0,1fr)] items-start gap-5 p-5 max-[900px]:grid-cols-1 max-[900px]:p-3.5 max-[760px]:grid-cols-[minmax(0,1fr)] max-[760px]:gap-2.5 max-[760px]:p-2.5"
        style={{ '--accent': cert.accent } as CSSProperties}
      >
        <QuestionMap
          items={items}
          current={s.idx}
          count={`${answered}/${n}`}
          onGo={go}
          mode="run"
          open={mapOpen}
          setOpen={setMapOpen}
        />
        <main className="main flex min-w-0 flex-col gap-4 max-[760px]:gap-2.5">
          <div
            className="main flex min-w-0 flex-col gap-4 max-[760px]:gap-2.5"
            id="main-slot"
          >
            <div className="stats flex flex-wrap items-center gap-2.5 max-[760px]:gap-[5px] max-[760px]:[&_button:disabled]:hidden">
              <Chip color="ok">Đã làm {answered}</Chip>
              <Chip color="gray-ink">Chưa làm {left}</Chip>
            </div>
            <Progress value={(answered / n) * 100} />
            <section
              ref={card}
              className="panel qcard rounded-[16px] border border-line bg-surface p-[clamp(18px,3vw,32px)] shadow-panel max-[760px]:p-[15px]"
            >
              <QuestionCard
                question={q}
                number={s.idx + 1}
                selected={selected}
                mode="exam"
                onSelect={select}
              />
              {q.m > 1 && (
                <div className="hint mt-3.5 text-[13px] text-muted">
                  Đã chọn {selected.length}/{q.m}
                </div>
              )}
              <div className="qfoot mt-[26px] flex flex-wrap justify-between gap-2.5 border-t border-line pt-5 max-[760px]:mt-[18px] max-[760px]:gap-1.5 max-[760px]:pt-[13px] max-[760px]:[&>button]:flex-1 max-[760px]:[&>button]:px-1.5 max-[760px]:[&>button]:whitespace-normal">
                <button
                  className={buttonClass()}
                  id="btn-prev"
                  disabled={s.idx === 0}
                  onClick={() => go(s.idx - 1)}
                >
                  <Icon name="arrowL" />
                  Câu trước
                </button>
                <button
                  className={buttonClass('primary')}
                  id="btn-next"
                  disabled={s.idx === n - 1}
                  onClick={() => go(s.idx + 1)}
                >
                  Câu tiếp <Icon name="arrowR" />
                </button>
              </div>
            </section>
          </div>
        </main>
      </div>
      {confirm && (
        <ConfirmDialog
          title="Nộp bài thi?"
          confirmLabel="Nộp bài"
          cancelLabel="Làm tiếp"
          onCancel={() => setConfirm(false)}
          onConfirm={() => {
            setConfirm(false);
            onSubmit();
          }}
        >
          {left ? (
            <>
              Bạn còn <b>{left}</b> câu chưa làm (Đã làm {answered}/{n}). Các câu chưa làm sẽ bị
              tính là sai.
            </>
          ) : (
            <>
              Bạn đã trả lời đủ {n}/{n} câu.
            </>
          )}
          <br />
          Bạn có chắc chắn muốn nộp bài?
        </ConfirmDialog>
      )}
    </>
  );
}
