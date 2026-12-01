import type { ReactNode } from 'react';
import React from 'react';

import type { Question, QuestionView, Language, ReviewStatus } from '../catalog/types';
import { L, same } from '../core/utils.ts';
import { Toggle } from './components/toggle-group';
import { Icon } from './Icon';
import { formatQuestionStem } from './question-card.ts';

// Only the curated question bank contains rich HTML. All application controls
// and labels are React elements; data is never used as executable event markup.
function Rich({ html, className }: { html: string; className?: string }) {
  return (
    <div
      className={className}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function LocalizedRich({ en, vi, language }: { en: string; vi: string; language: Language }) {
  return (
    <>
      <Rich html={language === 'vi' || language === 'both' ? vi : en} />
      {language === 'both' && (
        <Rich
          className="en mt-2 border-t border-dashed border-line pt-2 text-[.92em] font-normal text-muted"
          html={en}
        />
      )}
    </>
  );
}

export function QuestionCard({
  question: q,
  number,
  mode,
  selected = [],
  checked = false,
  showResult = false,
  status,
  memoryTag,
  language = 'en',
  peek = false,
  onPeek,
  onSelect,
}: {
  question: QuestionView;
  number: number;
  mode: 'learn' | 'exam' | 'review';
  selected?: string[];
  checked?: boolean;
  showResult?: boolean;
  status?: ReviewStatus;
  memoryTag?: ReactNode;
  language?: Language;
  peek?: boolean;
  onPeek?: () => void;
  onSelect?: (key: string) => void;
}) {
  const multi = q.m > 1;
  const lang = mode === 'learn' && q.v ? (peek ? 'both' : language) : 'en';
  const locked = checked || mode === 'review';
  const labels = { correct: '✓ Chính xác', incorrect: '✗ Chưa đúng', unanswered: 'Chưa trả lời' };

  return (
    <>
      <div className="qhead mb-3 flex flex-wrap items-center gap-2 text-[13px] font-semibold text-muted max-[760px]:mb-3 max-[760px]:gap-1.5 min-[1800px]:text-sm">
        <span className="qnum rounded-md bg-primary px-3 py-1 text-[13px] font-semibold text-primary-foreground group-data-[status=correct]/review:bg-ok-soft group-data-[status=correct]/review:text-ok group-data-[status=incorrect]/review:bg-bad-soft group-data-[status=incorrect]/review:text-bad group-data-[status=unanswered]/review:bg-gray-ui group-data-[status=unanswered]/review:text-gray-ink">
          Câu {number}
        </span>
        {mode === 'review' && status && (
          <span
            className={
              'tag review-result rounded-full px-2.5 py-1 font-bold ' +
              (status === 'correct'
                ? 'correct bg-ok-soft text-ok'
                : status === 'incorrect'
                  ? 'incorrect bg-bad-soft text-bad'
                  : 'unanswered bg-surface-alt text-muted')
            }
          >
            {labels[status]}
          </span>
        )}
        {multi ? (
          <span className="tag rounded-full bg-warn-soft px-2.5 py-1 text-warn">
            Chọn {q.m} đáp án
          </span>
        ) : (
          <span>Chọn 1 đáp án</span>
        )}
        {mode !== 'exam' && q.qualityFlags?.includes('content') && (
          <span
            className="quality-tag content inline-flex max-w-full items-center rounded-full bg-warn-soft px-2.5 py-1 text-xs leading-normal font-bold text-warn"
            title="Câu hỏi hoặc lựa chọn có thể bị thiếu, sai chữ hoặc không đầy đủ."
          >
            Nội dung có thể bị lỗi
          </span>
        )}
        {mode !== 'exam' && q.qualityFlags?.includes('answer') && (
          <span
            className="quality-tag answer inline-flex max-w-full items-center rounded-full bg-bad-soft px-2.5 py-1 text-xs leading-normal font-bold text-bad"
            title="Đáp án đang dùng để chấm điểm có thể chưa chính xác hoặc chưa được xác minh."
          >
            Đáp án có thể sai
          </span>
        )}
        {mode !== 'exam' && memoryTag}
        {mode === 'learn' && (q.v || q.hasTranslation) && language !== 'both' && (
          <Toggle
            id="btn-peek"
            className={
              'peek ml-auto cursor-pointer rounded-full border border-accent px-3 py-1 text-xs font-bold hover:bg-accent hover:text-accent-foreground max-[760px]:min-h-11 max-[760px]:min-w-11 ' +
              (peek
                ? 'on border-primary bg-primary text-primary-foreground'
                : 'bg-transparent text-primary')
            }
            pressed={peek}
            onPressedChange={onPeek}
          >
            {peek ? 'Ẩn bản dịch' : 'EN+VI'}
          </Toggle>
        )}
      </div>
      <div className="qtext rich mb-4 min-w-0 text-base leading-relaxed font-bold [overflow-wrap:anywhere] max-[760px]:mb-4 max-[760px]:leading-[1.55] max-[560px]:text-base min-[1536px]:text-[17px] min-[1800px]:text-lg [&_.en]:border-t-0 [&_.en]:pt-0 [&_.en]:[font-weight:inherit] [&_.stem-ask]:mt-[1em] [&_.stem-ask]:mb-0 [&_.stem-ask]:font-bold [&_.stem-group]:mb-[1em] [&_.stem-item]:px-3.5 [&_.stem-item]:py-2.5 [&_.stem-item]:leading-[1.6] max-[760px]:[&_.stem-item]:px-3 max-[760px]:[&_.stem-item]:py-2 [&_.stem-item+.stem-item]:border-t [&_.stem-item+.stem-item]:border-line [&_.stem-item-label]:font-bold [&_.stem-items]:mt-[.65em] [&_.stem-items]:overflow-hidden [&_.stem-items]:rounded-xl [&_.stem-items]:border [&_.stem-items]:border-line [&_.stem-items]:bg-surface-alt [&_.stem-request-label]:mb-1 [&_.stem-request-label]:block [&_a]:text-primary [&_a]:underline [&_ol]:my-[.4em] [&_ol]:mb-[.8em] [&_ol]:list-decimal [&_ol]:pl-[1.4em] [&_p]:mb-[.75em] [&_p:last-child]:mb-0 [&_pre]:max-w-full [&_pre]:overflow-auto [&_pre]:rounded-[10px] [&_pre]:bg-surface-alt [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto [&_ul]:my-[.4em] [&_ul]:mb-[.8em] [&_ul]:list-disc [&_ul]:pl-[1.4em]">
        <LocalizedRich
          en={formatQuestionStem(q.q)}
          vi={formatQuestionStem(q.v?.q ?? q.q)}
          language={lang}
        />
      </div>
      <div className={'opts grid gap-2 ' + (multi ? 'multi' : '')}>
        {q.o.map((op, i) => {
          const correct = q.a?.includes(op.k) ?? false,
            chosen = selected.includes(op.k);
          const state = showResult
            ? correct
              ? 'right'
              : chosen
                ? 'wrong'
                : 'default'
            : chosen
              ? 'sel'
              : 'default';
          const cls =
            'opt group flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 text-left leading-relaxed min-[1800px]:text-[17px] transition-colors duration-150 disabled:cursor-default enabled:cursor-pointer max-[760px]:gap-2 max-[760px]:px-2.5 max-[760px]:py-3 ' +
            {
              right: 'right border-ok/60 bg-ok-soft',
              wrong: 'wrong border-bad/60 bg-bad-soft',
              sel: 'sel border-primary bg-primary-soft ring-1 ring-primary',
              default:
                'border-line bg-surface enabled:hover:border-primary/70 enabled:hover:bg-primary-soft/40',
            }[state];

          return (
            <Toggle
              key={op.k}
              className={cls}
              data-opt={op.k}
              disabled={locked}
              pressed={chosen}
              onPressedChange={() => onSelect?.(op.k)}
            >
              <span
                className={
                  'mark grid size-[30px] shrink-0 place-items-center border-2 text-[13px] font-bold transition-colors max-[760px]:size-[26px] ' +
                  (multi ? 'rounded-md' : 'rounded-full') +
                  ' ' +
                  {
                    right: 'border-ok bg-ok text-ok-foreground',
                    wrong: 'border-bad bg-bad text-bad-foreground',
                    sel: 'border-primary bg-primary text-primary-foreground',
                    default: 'border-line text-muted',
                  }[state]
                }
              >
                {showResult ? correct ? <Icon name="check" /> : chosen ? '✗' : L(i) : L(i)}
              </span>
              <div className="t rich min-w-0 flex-1 pt-1 [overflow-wrap:anywhere] max-[760px]:pt-0 [&_a]:text-primary [&_a]:underline [&_ol]:my-[.4em] [&_ol]:mb-[.8em] [&_ol]:list-decimal [&_ol]:pl-[1.4em] [&_p]:mb-[.75em] [&_p:last-child]:mb-0 [&_pre]:max-w-full [&_pre]:overflow-auto [&_pre]:rounded-[10px] [&_pre]:bg-surface-alt [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto [&_ul]:my-[.4em] [&_ul]:mb-[.8em] [&_ul]:list-disc [&_ul]:pl-[1.4em]">
                <LocalizedRich
                  en={op.h}
                  vi={q.v?.o[i] ?? op.h}
                  language={lang}
                />
                {showResult && q.id.startsWith('ccarp-') && (
                  <p className="mt-1 text-xs text-muted">Ký hiệu đề gốc: {op.k}</p>
                )}
                {showResult && (chosen || correct) && (
                  <span className="choice-flags mt-2 flex flex-wrap gap-1.5">
                    {chosen && (
                      <span className="choice-flag chosen inline-flex rounded-md bg-primary-soft px-2 py-0.5 text-[11px] leading-normal font-bold text-primary">
                        Bạn đã chọn
                      </span>
                    )}
                    {correct && (
                      <span className="choice-flag correct inline-flex rounded-md bg-ok-soft px-2 py-0.5 text-[11px] leading-normal font-bold text-ok">
                        Đáp án đúng
                      </span>
                    )}
                    {chosen && !correct && (
                      <span className="choice-flag incorrect inline-flex rounded-md bg-bad-soft px-2 py-0.5 text-[11px] leading-normal font-bold text-bad">
                        Đáp án sai
                      </span>
                    )}
                  </span>
                )}
              </div>
            </Toggle>
          );
        })}
      </div>
    </>
  );
}

export function AnswerTip({ question: q }: { question: Question }) {
  const tip = q.tip;
  if (!tip || typeof tip.text !== 'string') return null;
  const caution = tip.kind === 'caution';
  const cues = !caution && Array.isArray(tip.cues) ? tip.cues : [];

  return (
    <aside
      className={
        'answer-tip mt-3.5 rounded-[10px] border border-l-[3px] border-line bg-surface px-3.5 py-3 text-sm leading-[1.65] [overflow-wrap:anywhere] text-ink [&_code]:[overflow-wrap:anywhere] [&_code]:whitespace-normal [&_h5]:mb-1.5 [&_h5]:font-bold ' +
        (caution ? 'caution border-l-bad!' : 'border-l-accent!')
      }
    >
      <h5>{caution ? 'Lưu ý khi làm câu này' : 'Mẹo nhận diện đáp án'}</h5>
      <p>{tip.text}</p>
      {!caution && tip.contrast && (
        <p className="tip-contrast mt-2 border-t border-dashed border-line pt-2">
          <b>Phân biệt với câu dễ nhầm:</b> {tip.contrast}
        </p>
      )}
      {cues.length > 0 && (
        <div className="tip-keywords mt-2 text-[13px] text-muted">
          <b>Cụm từ cần nhận diện (chỉ trong ngữ cảnh câu này):</b>{' '}
          {cues.map((cue, i) => (
            <React.Fragment key={i}>
              {i > 0 ? ' · ' : ''}
              <code>{cue.label || cue.phrase}</code>
            </React.Fragment>
          ))}
        </div>
      )}
    </aside>
  );
}

export function Explanation({
  question: q,
  language = 'en',
}: {
  question: Question;
  language?: Language;
}) {
  return (
    <>
      {(q.e || q.v?.e) && (
        <div className="why rich min-w-0 text-sm [overflow-wrap:anywhere] text-ink opacity-92 [&_a]:text-primary [&_a]:underline [&_ol]:my-[.4em] [&_ol]:mb-[.8em] [&_ol]:list-decimal [&_ol]:pl-[1.4em] [&_p]:mb-[.75em] [&_p:last-child]:mb-0 [&_pre]:max-w-full [&_pre]:overflow-auto [&_pre]:rounded-[10px] [&_pre]:bg-surface-alt [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto [&_ul]:my-[.4em] [&_ul]:mb-[.8em] [&_ul]:list-disc [&_ul]:pl-[1.4em]">
          <b>Giải thích:</b>
          {q.id.startsWith('ccarp-') && (
            <p className="text-xs text-muted">
              Các chữ cái trong lời giải là ký hiệu đề gốc, không phải thứ tự sau khi xáo trộn.
            </p>
          )}
          {q.e && q.v?.e ? (
            <LocalizedRich
              en={q.e}
              vi={q.v.e}
              language={language}
            />
          ) : (
            <Rich html={q.e ?? q.v?.e ?? ''} />
          )}
        </div>
      )}
      <AnswerTip question={q} />
    </>
  );
}

export function Feedback({
  question: q,
  selected,
  reveal = false,
  language = 'en',
}: {
  question: Question;
  selected: string[];
  reveal?: boolean;
  language?: Language;
}) {
  const ok = same(selected, q.a),
    none = !selected.length && reveal;
  const letters = q.a
    .map((k) => L(q.o.findIndex((o) => o.k === k)))
    .sort()
    .join(', ');

  return (
    <div
      className={
        'feedback mt-5 rounded-[14px] border px-4 py-4 [&_h4]:mb-1.5 [&_h4]:text-[15px] [&_h4]:font-bold ' +
        (none
          ? 'info border-primary/40 bg-card [&_h4]:text-primary'
          : ok
            ? 'ok border-ok/40 bg-card [&_h4]:text-ok'
            : 'ko border-bad/40 bg-card [&_h4]:text-bad')
      }
    >
      <h4>{none ? '? đáp án' : ok ? '✓ Chính xác!' : '✗ Chưa đúng'}</h4>
      <div className="ans mb-2 text-sm">
        Đáp án đúng: <b>{letters}</b>
      </div>
      <Explanation
        question={q}
        language={language}
      />
    </div>
  );
}
