import type { DisplayQuestion } from '#/catalog/types.ts';
import { useUiTranslation } from '#/core/i18n.ts';
import { L } from '#/core/utils.ts';
import { ProtectedContent } from '#/practice/question/ProtectedContent.tsx';
import { Toggle } from '#/ui/components/toggle-group.tsx';

import { Rich } from './Rich.tsx';

export function QuestionChoices({
  question: q,
  selected,
  locked,
  showResult,
  onSelect,
}: {
  question: DisplayQuestion;
  selected: string[];
  locked: boolean;
  showResult: boolean;
  onSelect?: (key: string) => void;
}) {
  const { t } = useUiTranslation();
  const multi = q.m > 1;

  return (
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
          'opt group flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 text-left text-base leading-relaxed transition-colors duration-150 disabled:cursor-default enabled:cursor-pointer max-[760px]:gap-2 max-[760px]:px-2.5 max-[760px]:py-3 ' +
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
            aria-label={'kind' in q ? L(i) : undefined}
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
              {L(i)}
            </span>
            <div className="t rich min-w-0 flex-1 pt-1 [overflow-wrap:anywhere] max-[760px]:pt-0 [&_a]:text-primary [&_a]:underline [&_ol]:my-[.4em] [&_ol]:mb-[.8em] [&_ol]:list-decimal [&_ol]:pl-[1.4em] [&_p]:mb-[.75em] [&_p:last-child]:mb-0 [&_pre]:max-w-full [&_pre]:overflow-auto [&_pre]:rounded-[10px] [&_pre]:bg-surface-alt [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto [&_ul]:my-[.4em] [&_ul]:mb-[.8em] [&_ul]:list-disc [&_ul]:pl-[1.4em]">
              {'kind' in q ? (
                <>
                  <ProtectedContent
                    question={q}
                    section="choice"
                    choiceKey={op.k}
                  />
                  {q.translationLocale && (
                    <ProtectedContent
                      question={{ ...q, language: q.translationLocale }}
                      section="choice"
                      choiceKey={op.k}
                      className="choice-translation mt-1 text-sm text-muted min-[1800px]:text-base [&:lang(ja)]:leading-[1.75] [&:lang(vi)]:italic"
                    />
                  )}
                </>
              ) : (
                <>
                  <Rich
                    html={'h' in op ? op.h : ''}
                    lang={q.translation ? 'en' : undefined}
                  />
                  {q.translation && (
                    <Rich
                      html={q.translation.choices[op.k]}
                      lang={q.translation.locale ?? 'vi'}
                      className="choice-translation mt-1 text-sm text-muted min-[1800px]:text-base [&:lang(ja)]:leading-[1.75] [&:lang(vi)]:italic"
                    />
                  )}
                </>
              )}
              {showResult && (chosen || correct) && (
                <span className="choice-flags mt-2 flex flex-wrap gap-1.5">
                  {chosen && (
                    <span className="choice-flag chosen inline-flex rounded-md bg-primary-soft px-2 py-0.5 text-[11px] leading-normal font-bold text-primary">
                      {t('question.yourChoice')}
                    </span>
                  )}
                  {correct && (
                    <span className="choice-flag correct inline-flex rounded-md bg-ok-soft px-2 py-0.5 text-[11px] leading-normal font-bold text-ok">
                      {t('question.right')}
                    </span>
                  )}
                  {chosen && !correct && (
                    <span className="choice-flag incorrect inline-flex rounded-md bg-bad-soft px-2 py-0.5 text-[11px] leading-normal font-bold text-bad">
                      {t('question.wrong')}
                    </span>
                  )}
                </span>
              )}
            </div>
          </Toggle>
        );
      })}
    </div>
  );
}
