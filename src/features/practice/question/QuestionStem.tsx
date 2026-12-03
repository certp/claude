import { formatQuestionStem } from '#/catalog/question-format.ts';
import type { DisplayQuestion } from '#/catalog/types.ts';
import { ProtectedContent } from '#/practice/question/ProtectedContent.tsx';

import { Rich } from './Rich.tsx';

export function QuestionStem({ question: q }: { question: DisplayQuestion }) {
  return (
    <div className="qtext rich mb-4 min-w-0 text-base leading-relaxed font-bold [overflow-wrap:anywhere] max-[760px]:mb-4 max-[760px]:leading-[1.55] [&_.en]:border-t-0 [&_.en]:pt-0 [&_.en]:[font-weight:inherit] [&_.stem-ask]:mt-[1em] [&_.stem-ask]:mb-0 [&_.stem-ask]:font-bold [&_.stem-group]:mb-[1em] [&_.stem-item]:px-3.5 [&_.stem-item]:py-2.5 [&_.stem-item]:leading-[1.6] max-[760px]:[&_.stem-item]:px-3 max-[760px]:[&_.stem-item]:py-2 [&_.stem-item+.stem-item]:border-t [&_.stem-item+.stem-item]:border-line [&_.stem-item-label]:font-bold [&_.stem-items]:mt-[.65em] [&_.stem-items]:overflow-hidden [&_.stem-items]:rounded-xl [&_.stem-items]:border [&_.stem-items]:border-line [&_.stem-items]:bg-surface-alt [&_.stem-request-label]:mb-1 [&_.stem-request-label]:block [&_a]:text-primary [&_a]:underline [&_ol]:my-[.4em] [&_ol]:mb-[.8em] [&_ol]:list-decimal [&_ol]:pl-[1.4em] [&_p]:mb-[.75em] [&_p:last-child]:mb-0 [&_pre]:max-w-full [&_pre]:overflow-auto [&_pre]:rounded-[10px] [&_pre]:bg-surface-alt [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto [&_ul]:my-[.4em] [&_ul]:mb-[.8em] [&_ul]:list-disc [&_ul]:pl-[1.4em]">
      {'kind' in q ? (
        <>
          <ProtectedContent
            question={q}
            section="stem"
          />
          {q.translationLocale && (
            <ProtectedContent
              question={{ ...q, language: q.translationLocale }}
              section="stem"
              className="question-translation mt-1 text-sm font-normal text-muted min-[1800px]:text-base [&:lang(ja)]:leading-[1.75] [&:lang(vi)]:italic"
            />
          )}
        </>
      ) : (
        <>
          <Rich
            html={formatQuestionStem(q.q)}
            lang={q.translation ? 'en' : undefined}
          />
          {q.translation && (
            <Rich
              html={formatQuestionStem(q.translation.q)}
              lang={q.translation.locale ?? 'vi'}
              className="question-translation mt-1 text-sm font-normal text-muted min-[1800px]:text-base [&:lang(ja)]:leading-[1.75] [&:lang(vi)]:italic"
            />
          )}
        </>
      )}
    </div>
  );
}
