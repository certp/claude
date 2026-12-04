import { createQuestionReader } from './question-reader';
import {
  type TextRange,
  type QuestionPresentation,
  type SurfaceRequest,
  type SurfaceFrame,
} from './question-surface';
import type {
  CertId,
  QuestionGrades,
  QuestionMetadata,
  QuestionView,
  ReadableQuestionBank,
} from './types';
import { createWorkerTransport } from './worker-transport';

export { createWorkerTransport } from './worker-transport';

const transport = createWorkerTransport(
  () => new Worker(new URL('./question-bank.worker.ts', import.meta.url), { type: 'module' }),
);

export async function loadWorkerQuestionBank(cert: CertId): Promise<ReadableQuestionBank> {
  const qs = await transport.request<QuestionMetadata[]>({ cert, operation: 'metadata' });

  return {
    cert,
    qs,
    byId: Object.assign(
      Object.create(null),
      Object.fromEntries(qs.map((question) => [question.id, question])),
    ),
    reader: createQuestionReader({
      get: (id, reveal, signal, language, explanationLanguage) =>
        transport.request<QuestionView>(
          { cert, operation: 'question', id, reveal, language, explanationLanguage },
          signal,
        ),
      prepare: async (language, signal) => {
        await transport.request<QuestionMetadata[]>(
          { cert, operation: 'metadata', language },
          signal,
        );
      },
      grade: (answers, signal) =>
        transport.request<QuestionGrades>({ cert, operation: 'grade', answers }, signal),
    }),
  };
}

export function describeWorkerQuestion(
  cert: CertId,
  id: string,
  reveal: boolean,
  language: QuestionPresentation['language'],
  explanationLanguage: QuestionPresentation['explanationLanguage'],
  signal: AbortSignal,
) {
  return transport.request<QuestionPresentation>(
    {
      cert,
      operation: 'question',
      id,
      reveal,
      language,
      explanationLanguage,
      presentation: 'presentation',
    },
    signal,
  );
}

export function renderWorkerSurface(
  question: Pick<QuestionPresentation, 'id' | 'cert' | 'language' | 'explanationLanguage'> & {
    reveal: boolean;
  },
  surface: SurfaceRequest,
  signal: AbortSignal,
) {
  return transport.request<SurfaceFrame>(
    {
      cert: question.cert,
      operation: 'question',
      id: question.id,
      reveal: question.reveal,
      language: question.language,
      explanationLanguage: question.explanationLanguage,
      presentation: surface,
    },
    signal,
  );
}

export async function copyWorkerQuestion(
  question: QuestionPresentation,
  copy: 'question' | 'explanation',
  signal: AbortSignal,
): Promise<string> {
  const order = question.o.map(({ k }) => k);
  const reveal = copy === 'explanation';
  if (reveal && (!question.a || !question.hasExplanation))
    throw new Error('Explanation unavailable');

  const read = (language: QuestionPresentation['language']) =>
    transport.request<string>(
      {
        cert: question.cert,
        operation: 'question',
        id: question.id,
        reveal,
        language,
        explanationLanguage: reveal ? question.explanationLanguage : undefined,
        presentation: { copy, order },
      },
      signal,
    );

  const primary = await read(question.language);
  signal.throwIfAborted();
  if (typeof primary !== 'string' || !primary.trim()) throw new Error('Copy unavailable');
  if (reveal || !question.translationLocale) return primary;

  const secondary = await read(question.translationLocale);
  signal.throwIfAborted();
  if (typeof secondary !== 'string' || !secondary.trim()) throw new Error('Copy unavailable');

  return primary + '\n\n---\n\n' + secondary;
}

export function copyWorkerSelection(
  question: Pick<QuestionPresentation, 'id' | 'cert' | 'language' | 'explanationLanguage'> & {
    reveal: boolean;
  },
  section: Pick<SurfaceRequest, 'section' | 'choiceKey' | 'order'>,
  range: TextRange,
  signal: AbortSignal,
) {
  return transport.request<string>(
    {
      cert: question.cert,
      operation: 'question',
      id: question.id,
      reveal: question.reveal,
      language: question.language,
      explanationLanguage: question.explanationLanguage,
      presentation: { copy: 'selection', ...section, ...range },
    },
    signal,
  );
}
