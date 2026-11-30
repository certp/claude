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
import {
  buttonClass,
  practiceLayoutClass,
  practiceMainClass,
  questionPanelClass,
  questionControlsClass,
} from '../ui/classes';
import { Button } from '../ui/components/button';
import { Card } from '../ui/components/card';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Icon } from '../ui/Icon';
import { Topbar, QuestionMap, Progress, Chip } from '../ui/PracticeLayout';
import { QuestionCard } from '../ui/QuestionCard';
import { useKeyboard, useQuestionNavigation } from '../ui/usePractice';
import { exSel } from './exam-session.ts';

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
  const { mapOpen, setMapOpen, card, go, select } = useQuestionNavigation(bank, update);
  const questions = bank.byId,
    id = s.ids[s.idx],
    q: Question = displayedQuestion(questions[id], s),
    n = s.ids.length;
  const selected = exSel(s, id);
  const items = s.ids.map((id) => ({
    id,
    m: questions[id].m,
    cls: exSel(s, id).length ? 'done' : '',
  }));

  const answered = items.filter((item) => item.cls === 'done').length;
  const left = n - answered;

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
        <Button
          className={buttonClass('primary')}
          id="btn-submit"
          onClick={() => setConfirm(true)}
        >
          <Icon name="send" />
          Nộp bài
        </Button>
      </Topbar>
      <div
        className={practiceLayoutClass}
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
        <main className={practiceMainClass}>
          <div
            className={practiceMainClass}
            id="main-slot"
          >
            <div className="stats flex flex-wrap items-center gap-2.5 max-[760px]:gap-[5px] max-[760px]:[&_button:disabled]:hidden">
              <Chip color="ok">Đã làm {answered}</Chip>
              <Chip color="gray-ink">Chưa làm {left}</Chip>
            </div>
            <Progress value={(answered / n) * 100} />
            <Card
              ref={card}
              className={questionPanelClass}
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
              <div className={questionControlsClass}>
                <Button
                  className={buttonClass()}
                  id="btn-prev"
                  disabled={s.idx === 0}
                  onClick={() => go(s.idx - 1)}
                >
                  <Icon name="arrowL" />
                  Câu trước
                </Button>
                <Button
                  className={buttonClass('primary')}
                  id="btn-next"
                  disabled={s.idx === n - 1}
                  onClick={() => go(s.idx + 1)}
                >
                  Câu tiếp <Icon name="arrowR" />
                </Button>
              </div>
            </Card>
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
